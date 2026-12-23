import { NextResponse } from "next/server";
import { requireAdmin, safeError } from "@/lib/server";
export async function GET(request: Request) {
  try {
    const { client } = await requireAdmin();
    const urlObj = new URL(request.url);
    const days = Number(urlObj.searchParams.get("days") || 1);
    if (![1, 7, 30].includes(days))
      return NextResponse.json(
        { message: "Некоректний період" },
        { status: 400 },
      );
    const storeDays = Number(urlObj.searchParams.get("storeDays") || days);
    const validStoreDays = [1, 7, 30].includes(storeDays) ? storeDays : days;

    // Start of today in Europe/Kyiv when validStoreDays === 1
    let sinceStore: string;
    if (validStoreDays === 1) {
      const kyivDate = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Kyiv",
      }).format(new Date());
      const offsetMatch = new Intl.DateTimeFormat("en-US", {
        timeZone: "Europe/Kyiv",
        timeZoneName: "shortOffset",
      })
        .formatToParts(new Date())
        .find((p) => p.type === "timeZoneName")?.value;
      const offsetHours = Number(offsetMatch?.replace(/[^\d+-]/g, "")) || 2;
      const sign = offsetHours >= 0 ? "+" : "-";
      const hh = String(Math.abs(offsetHours)).padStart(2, "0");
      sinceStore = new Date(`${kyivDate}T00:00:00${sign}${hh}:00`).toISOString();
    } else {
      sinceStore = new Date(
        Date.now() - validStoreDays * 24 * 60 * 60 * 1000,
      ).toISOString();
    }

    const [{ data, error }, storesRes, salesRes] = await Promise.all([
      client.rpc("dashboard_stats", { p_days: days }),
      client.from("stores").select("*"),
      client
        .from("store_stock_log")
        .select("store_code,gtin,product_id,product_name,delta,created_at")
        .eq("event_type", "sale")
        .neq("delta", 0)
        .gte("created_at", sinceStore)
        .order("created_at", { ascending: false })
        .limit(1000),
    ]);
    if (error) throw error;

    const salesRows = salesRes.data || [];
    const prodIds = [...new Set(salesRows.map((r: any) => r.product_id).filter(Boolean))];
    const gtins = [...new Set(salesRows.map((r: any) => r.gtin).filter(Boolean))];
    const [byIdRes, byGtinRes] = await Promise.all([
      prodIds.length
        ? client.from("products").select("id,gtin,price").in("id", prodIds)
        : Promise.resolve({ data: [] }),
      gtins.length
        ? client.from("products").select("id,gtin,price").in("gtin", gtins)
        : Promise.resolve({ data: [] }),
    ]);

    const priceById = new Map<string, number>();
    const priceByGtin = new Map<string, number>();
    for (const p of [...(byIdRes.data || []), ...(byGtinRes.data || [])] as any[]) {
      if (p.id) priceById.set(p.id, Number(p.price) || 0);
      if (p.gtin) priceByGtin.set(p.gtin, Number(p.price) || 0);
    }

    const storeList = (storesRes.data || []).map((s: any) => ({
      code: s.code ?? s.store_code ?? s.id,
      name: s.name ?? s.title ?? s.code ?? s.store_code ?? s.id,
    }));
    const storeMap = new Map<
      string,
      {
        store_code: string;
        store_name: string;
        events_count: number;
        estimated_revenue: number;
        items: {
          gtin: string;
          product_id: string | null;
          name: string;
          qty: number;
          unit_price: number;
          sum: number;
          last_at: string;
        }[];
      }
    >();
    for (const s of storeList) {
      storeMap.set(s.code, {
        store_code: s.code,
        store_name: s.name,
        events_count: 0,
        estimated_revenue: 0,
        items: [],
      });
    }

    for (const r of salesRows as any[]) {
      const code = r.store_code || "other";
      if (!storeMap.has(code)) {
        storeMap.set(code, {
          store_code: code,
          store_name: code,
          events_count: 0,
          estimated_revenue: 0,
          items: [],
        });
      }
      const bucket = storeMap.get(code)!;
      const qty = Math.abs(Number(r.delta) || 0);
      const unitPrice =
        (r.product_id ? priceById.get(r.product_id) : undefined) ??
        priceByGtin.get(r.gtin) ??
        0;
      const lineSum = Math.round(qty * unitPrice * 100) / 100;
      bucket.events_count += 1;
      bucket.estimated_revenue =
        Math.round((bucket.estimated_revenue + lineSum) * 100) / 100;

      const existing = bucket.items.find(
        (x) => (x.product_id && x.product_id === r.product_id) || x.gtin === r.gtin,
      );
      if (existing) {
        existing.qty = Number((existing.qty + qty).toFixed(3));
        existing.sum = Math.round((existing.sum + lineSum) * 100) / 100;
      } else {
        bucket.items.push({
          gtin: r.gtin,
          product_id: r.product_id || null,
          name: r.product_name || r.gtin,
          qty: Number(qty.toFixed(3)),
          unit_price: unitPrice,
          sum: lineSum,
          last_at: r.created_at,
        });
      }
    }

    const store_sales = [...storeMap.values()];

    return NextResponse.json(
      { ...(data as Record<string, unknown>), store_sales },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    const x = safeError(e);
    return NextResponse.json({ message: x.message }, { status: x.status });
  }
}
