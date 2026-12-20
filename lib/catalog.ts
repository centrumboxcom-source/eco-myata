import { unstable_cache } from "next/cache";
import { categorySchema, type Category } from "./product-admin";
import { createClient } from "@supabase/supabase-js";
import { products, categories, type Product } from "./data";

const SLIM_COLUMNS =
  "id,name,slug,price,old_price,image,category,category_ids,brand,stock,track_stock,available,active,tags,badge,weight,gtin,sku,featured,merchant_enabled,search_keywords,created_at";

async function fetchProductsRaw(columns = "*"): Promise<Product[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return products;
  const client = createClient(url, key);
  const result: Product[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await client
      .from("products")
      .select(columns)
      .eq("active", true)
      .order("created_at", { ascending: false })
      .order("id")
      .range(offset, offset + 999);
    if (error) throw new Error("Не вдалося завантажити каталог");
    result.push(...((data as unknown) as Product[]));
    if (data.length < 1000) break;
  }
  return result;
}

const getCachedProducts = unstable_cache(
  () => fetchProductsRaw("*"),
  ["catalog-products-v1"],
  { revalidate: 60, tags: ["catalog"] },
);

const getCachedCatalogIndex = unstable_cache(
  () => fetchProductsRaw(SLIM_COLUMNS),
  ["catalog-index-v1"],
  { revalidate: 60, tags: ["catalog"] },
);

export async function getProducts(): Promise<Product[]> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return products;
  }
  try {
    return await getCachedProducts();
  } catch {
    return await fetchProductsRaw("*");
  }
}

export async function getCatalogIndex(): Promise<Product[]> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return products;
  }
  try {
    return await getCachedCatalogIndex();
  } catch {
    return await fetchProductsRaw(SLIM_COLUMNS);
  }
}

const getCachedCategories = unstable_cache(
  async (): Promise<(Category & { color?: string })[]> => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
      key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key)
      return categories.map((c) => ({
        ...categorySchema.parse(c),
        color: c.color,
      }));
    const { data, error } = await createClient(url, key)
      .from("categories")
      .select("*")
      .order("sort_order");
    if (error) throw error;
    return data;
  },
  ["catalog-categories-v1"],
  { revalidate: 60, tags: ["catalog"] },
);

export async function getCategories(): Promise<
  (Category & { color?: string })[]
> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return categories.map((c) => ({
      ...categorySchema.parse(c),
      color: c.color,
    }));
  }
  return await getCachedCategories();
}
