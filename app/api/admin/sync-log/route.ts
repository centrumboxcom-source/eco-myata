import { NextResponse } from "next/server";
import { requireAdmin, safeError } from "@/lib/server";

export async function GET(request: Request) {
  try {
    const { client } = await requireAdmin();
    const sp = new URL(request.url).searchParams;
    const page = Math.max(0, Number(sp.get("page")) || 0);
    const pageSize = Math.min(
      100,
      Math.max(10, Number(sp.get("pageSize")) || 50),
    );
    const store = (sp.get("store") || "").trim();
    const event = (sp.get("event") || "").trim();
    const q = (sp.get("q") || "").trim().replace(/[,()]/g, " ");

    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    let logQuery = client
      .from("store_stock_log")
      .select("*", { count: "exact" })
      .neq("delta", 0)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });

    if (store) logQuery = logQuery.eq("store_code", store);
    if (event) logQuery = logQuery.eq("event_type", event);
    if (q) {
      logQuery = logQuery.or(`product_name.ilike.%${q}%,gtin.ilike.%${q}%`);
    }

    const from = page * pageSize;
    const [logsRes, storesRes, latestRes, summaryRes] = await Promise.all([
      logQuery.range(from, from + pageSize - 1),
      client.from("stores").select("*"),
      client
        .from("store_stock")
        .select("synced_at")
        .not("synced_at", "is", null)
        .order("synced_at", { ascending: false })
        .limit(1),
      client
        .from("store_stock_log")
        .select("event_type")
        .neq("delta", 0)
        .gte("created_at", since24h),
    ]);

    if (logsRes.error) {
      if (logsRes.error.code === "42P01") {
        return NextResponse.json({
          items: [],
          total: 0,
          page,
          pageSize,
          lastSyncedAt: latestRes.data?.[0]?.synced_at || null,
          stores: [],
          summary: {
            total24h: 0,
            sales24h: 0,
            restocks24h: 0,
            reactivated24h: 0,
            newGtin24h: 0,
          },
          migrationMissing: true,
        });
      }
      throw logsRes.error;
    }

    const storeList = (storesRes.data || []).map((s: any) => ({
      code: s.code ?? s.store_code ?? s.id,
      name: s.name ?? s.title ?? s.code ?? s.store_code ?? s.id,
    }));
    const storeNames = new Map(storeList.map((s) => [s.code, s.name]));

    const items = (logsRes.data || []).map((row: any) => ({
      ...row,
      store_name: storeNames.get(row.store_code) || row.store_code,
    }));

    const summaryRows = summaryRes.data || [];
    const summary = {
      total24h: summaryRows.length,
      sales24h: summaryRows.filter((r: any) => r.event_type === "sale").length,
      restocks24h: summaryRows.filter((r: any) => r.event_type === "restock")
        .length,
      reactivated24h: summaryRows.filter(
        (r: any) => r.event_type === "reactivated",
      ).length,
      newGtin24h: summaryRows.filter((r: any) => r.event_type === "new_gtin")
        .length,
    };

    return NextResponse.json(
      {
        items,
        total: logsRes.count ?? items.length,
        page,
        pageSize,
        lastSyncedAt: latestRes.data?.[0]?.synced_at || null,
        stores: storeList,
        summary,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    const x = safeError(e);
    return NextResponse.json({ message: x.message }, { status: x.status });
  }
}
