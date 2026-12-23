import "server-only";
import { requireAdmin, configured } from "./server";
import { getCategories } from "./catalog";
import { getSettings } from "./settings";
import {
  products as sampleProducts,
  categories as sampleCategories,
} from "./data";
import { defaultSettings } from "./store-settings";

type Row = Record<string, any>;

export async function getAdminCategories(): Promise<Row[]> {
  if (!configured()) return sampleCategories as Row[];
  await requireAdmin();
  return (await getCategories()) as Row[];
}

export async function getAdminSettings(): Promise<Record<string, any>> {
  if (!configured()) return { ...defaultSettings };
  await requireAdmin();
  return (await getSettings()) as Record<string, any>;
}

export async function getAdminProductById(id: string): Promise<Row | null> {
  if (!configured()) {
    return (sampleProducts as Row[]).find((p) => p.id === id) || null;
  }
  const { client } = await requireAdmin();
  const { data: prod, error } = await client
    .from("products")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!prod) return null;

  const [privRes, storesRes, stockRes] = await Promise.all([
    client
      .from("product_private")
      .select("*")
      .eq("product_id", id)
      .maybeSingle(),
    client.from("stores").select("*"),
    prod.gtin
      ? client.from("store_stock").select("*").eq("gtin", prod.gtin)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const storeNames = new Map(
    (storesRes.data || []).map((s: Row) => [
      s.code ?? s.store_code ?? s.id,
      s.name ?? s.title ?? s.code ?? s.store_code ?? s.id,
    ]),
  );

  return {
    ...prod,
    internal_note: privRes.data?.internal_note || "",
    tax_codes: privRes.data?.tax_codes || "",
    store_stocks: (stockRes.data || []).map((row: Row) => ({
      store_code: row.store_code,
      store_name: storeNames.get(row.store_code) || row.store_code,
      quantity: Number(row.quantity) || 0,
      synced_at: row.synced_at,
    })),
  };
}

export async function getAdminOrders(limit = 200): Promise<Row[]> {
  if (!configured()) return [];
  const { client } = await requireAdmin();
  const { data, error } = await client
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false })
    .order("id")
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function getAdminOrderById(id: string): Promise<{
  order: Row | null;
  products: Row[];
}> {
  if (!configured()) return { order: null, products: [] };
  const { client } = await requireAdmin();
  const { data: order, error } = await client
    .from("orders")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!order) return { order: null, products: [] };

  const itemIds = Array.isArray(order.items)
    ? order.items.map((i: Row) => i.id).filter(Boolean)
    : [];
  if (!itemIds.length) return { order, products: [] };

  const { data: prods } = await client
    .from("products")
    .select("id,name,image,gtin,sku,stock")
    .in("id", itemIds);

  const gtins = [...new Set((prods || []).map((p: Row) => p.gtin).filter(Boolean))];
  const [storesRes, stockRes] = await Promise.all([
    client.from("stores").select("*"),
    gtins.length
      ? client.from("store_stock").select("*").in("gtin", gtins)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const storeNames = new Map(
    (storesRes.data || []).map((s: Row) => [
      s.code ?? s.store_code ?? s.id,
      s.name ?? s.title ?? s.code ?? s.store_code ?? s.id,
    ]),
  );
  const stockByGtin = new Map<string, Row[]>();
  for (const row of stockRes.data || []) {
    if (!row.gtin) continue;
    const list = stockByGtin.get(row.gtin) || [];
    list.push({
      store_code: row.store_code,
      store_name: storeNames.get(row.store_code) || row.store_code,
      quantity: Number(row.quantity) || 0,
    });
    stockByGtin.set(row.gtin, list);
  }

  const enriched = (prods || []).map((p: Row) => ({
    ...p,
    store_stocks: (p.gtin ? stockByGtin.get(p.gtin) : undefined) || [],
  }));

  return { order, products: enriched };
}

export async function getAdminTable(
  table: "promocodes" | "posts" | "reviews",
): Promise<Row[]> {
  if (!configured()) return [];
  const { client } = await requireAdmin();
  const { data, error } = await client.from(table).select("*").order("id");
  if (error) throw error;
  return data || [];
}
