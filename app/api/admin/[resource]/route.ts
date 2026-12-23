import { integrationSecrets } from "@/lib/integration-secrets";
import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { requireAdmin, safeError } from "@/lib/server";
import { categorySchema } from "@/lib/product-admin";
import { productSchema } from "@/lib/validation";
import { settingsSchema, launchIssues } from "@/lib/store-settings";
import { merchantIssues } from "@/lib/merchant";
import { z } from "zod";
const image = z
  .string()
  .refine(
    (v) =>
      v.startsWith("/images/") ||
      /^https:\/\/[a-z0-9-]+\.supabase\.co\//.test(v),
    "Використайте фото зі Storage",
  );
const schemas = {
  products: productSchema,
  categories: categorySchema,
  promocodes: z
    .object({
      id: z.uuid().optional(),
      code: z
        .string()
        .trim()
        .min(2)
        .max(40)
        .transform((v) => v.toUpperCase()),
      type: z.enum(["percent", "fixed"]),
      value: z.coerce.number().positive(),
      active: z.boolean(),
      min_order: z.coerce.number().nonnegative(),
      max_uses: z.coerce.number().int().positive().nullable(),
      expires_at: z.iso.datetime().nullable(),
    })
    .refine(
      (p) => p.type !== "percent" || p.value <= 100,
      "Відсоток не може перевищувати 100",
    ),
  posts: z.object({
    id: z.uuid().optional(),
    slug: z.string().regex(/^[a-z0-9-]+$/),
    title: z.string().min(3).max(200),
    excerpt: z.string().max(1000),
    content: z.string().max(50000),
    image,
    published: z.boolean(),
  }),
};
function errorResponse(e: unknown) {
  if (e instanceof z.ZodError)
    return NextResponse.json(
      {
        message: e.issues
          .map((i) => i.path.join(".") + ": " + i.message)
          .join("; "),
      },
      { status: 400 },
    );
  const error = e as { message?: string; code?: string };
  const messages: Record<string, string> = {
    PRODUCT_CHANGED:
      "Товар змінився після відкриття: можливо, надійшло замовлення. Закрийте редактор, оновіть список і внесіть зміни повторно.",
    SLUG_RESERVED:
      "Ця адреса вже належить іншому товару або його старому посиланню.",
    INVALID_CATEGORY: "Оберіть наявну категорію.",
    INVALID_RELATED: "Схожий товар не знайдено або посилається на себе.",
    CATEGORY_IN_USE: "Категорія використовується товарами або рекомендаціями.",
    CATEGORY_CYCLE: "Категорії не можуть посилатися одна на одну по колу.",
    REFUND_REQUIRED:
      "Спочатку поверніть оплату в банку та зафіксуйте повернення.",
    PAYMENT_PENDING:
      "Рахунок ще очікує оплату. Спочатку анулюйте його у банку й дочекайтеся підтвердження.",
    CANCELLED_ORDER_CANNOT_REOPEN:
      "Скасоване замовлення не можна відновити. Створіть нове.",
    INVALID_PAYMENT_TRANSITION: "Ця зміна статусу оплати недоступна.",
  };
  const known = messages[error.message || ""];
  if (known) return NextResponse.json({ message: known }, { status: 409 });
  if (error.code === "23505")
    return NextResponse.json(
      { message: "Такий код або посилання вже існує." },
      { status: 409 },
    );
  if (error.code === "23503")
    return NextResponse.json(
      {
        message:
          "Запис використовується іншими даними. Спочатку змініть пов’язані записи.",
      },
      { status: 409 },
    );
  const x = safeError(e);
  return NextResponse.json({ message: x.message }, { status: x.status });
}
export async function GET(
  request: Request,
  { params }: { params: Promise<{ resource: string }> },
) {
  try {
    const { client } = await requireAdmin();
    const { resource } = await params;
    if (
      ![
        "products",
        "orders",
        "categories",
        "promocodes",
        "posts",
        "settings",
        "reviews",
      ].includes(resource)
    )
      return NextResponse.json({ message: "Не знайдено" }, { status: 404 });
    const urlObj = new URL(request.url);
    const sp = urlObj.searchParams;
    const page = Math.max(0, Number(sp.get("page")) || 0);
    let output: Record<string, any>[] = [];
    if (resource === "orders") {
      const { data, error } = await client
        .from(resource)
        .select("*")
        .order("created_at", { ascending: false })
        .order("id")
        .range(Math.floor(page) * 200, Math.floor(page) * 200 + 199);
      if (error) throw error;
      output = data;
    } else if (resource === "products" && sp.get("paged") === "1") {
      const pageSize = Math.min(100, Math.max(10, Number(sp.get("pageSize")) || 25));
      const q = (sp.get("q") || "").trim().replace(/[,()]/g, " ");
      const cat = (sp.get("category") || "").trim();
      const vis = (sp.get("visibility") || "").trim();
      const stk = (sp.get("stock") || "").trim();
      const sort = (sp.get("sort") || "new").trim();

      let query = client.from("products").select("*", { count: "exact" });
      if (q) {
        query = query.or(
          `name.ilike.%${q}%,sku.ilike.%${q}%,gtin.ilike.%${q}%,id.ilike.%${q}%`,
        );
      }
      if (cat) {
        const { data: cats } = await client.from("categories").select("id,parent_id");
        const branch = new Set<string>([cat]);
        let added = true;
        while (added && cats) {
          added = false;
          for (const c of cats) {
            if (c.parent_id && branch.has(c.parent_id) && !branch.has(c.id)) {
              branch.add(c.id);
              added = true;
            }
          }
        }
        const idsList = [...branch].join(",");
        query = query.or(`category.in.(${idsList}),category_ids.ov.{${idsList}}`);
      }
      if (vis === "discontinued") query = query.eq("discontinued", true);
      else if (vis === "draft")
        query = query.eq("active", false).eq("discontinued", false);
      else if (vis === "published")
        query = query.eq("active", true).eq("discontinued", false);
      if (stk === "out") query = query.or("available.eq.false,stock.eq.0");
      else if (stk === "low") query = query.gt("stock", 0).lte("stock", 5);

      if (sort === "asc") query = query.order("price", { ascending: true });
      else if (sort === "desc") query = query.order("price", { ascending: false });
      else if (sort === "name") query = query.order("name", { ascending: true });
      else query = query.order("created_at", { ascending: false }).order("id");

      const from = page * pageSize;
      const { data: productsPage, count, error: pageErr } = await query.range(
        from,
        from + pageSize - 1,
      );
      if (pageErr) throw pageErr;
      const pageRows = productsPage || [];
      const pageIds = pageRows.map((p: any) => p.id).filter(Boolean);
      const pageGtins = [...new Set(pageRows.map((p: any) => p.gtin).filter(Boolean))];

      const [notesRes, storesRes, stockRes] = await Promise.all([
        pageIds.length
          ? client.from("product_private").select("*").in("product_id", pageIds)
          : Promise.resolve({ data: [], error: null }),
        client.from("stores").select("*"),
        pageGtins.length
          ? client.from("store_stock").select("*").in("gtin", pageGtins)
          : Promise.resolve({ data: [], error: null }),
      ]);
      const byId = new Map((notesRes.data || []).map((n: any) => [n.product_id, n]));
      const storeNames = new Map(
        (storesRes.data || []).map((s: any) => [
          s.code ?? s.store_code ?? s.id,
          s.name ?? s.title ?? s.code ?? s.store_code ?? s.id,
        ]),
      );
      const stockByGtin = new Map<string, any[]>();
      for (const row of stockRes.data || []) {
        if (!row.gtin) continue;
        const list = stockByGtin.get(row.gtin) || [];
        list.push({
          store_code: row.store_code,
          store_name: storeNames.get(row.store_code) || row.store_code,
          quantity: Number(row.quantity) || 0,
          synced_at: row.synced_at,
        });
        stockByGtin.set(row.gtin, list);
      }
      const items = pageRows.map((p: any) => ({
        ...p,
        internal_note: byId.get(p.id)?.internal_note || "",
        tax_codes: byId.get(p.id)?.tax_codes || "",
        store_stocks: (p.gtin ? stockByGtin.get(p.gtin) : undefined) || [],
      }));
      return NextResponse.json(
        { items, total: count ?? items.length, page, pageSize },
        { headers: { "Cache-Control": "no-store" } },
      );
    } else if (resource === "products") {
      const fetchAll = async (table: string, orderCol: string) => {
        const rows: Record<string, any>[] = [];
        for (let offset = 0; ; offset += 1000) {
          const { data, error } = await client
            .from(table)
            .select("*")
            .order(orderCol)
            .range(offset, offset + 999);
          if (error) {
            if (table === "product_private")
              throw Error("Потрібна міграція 003_catalog_editor.sql.");
            throw error;
          }
          rows.push(...data);
          if (data.length < 1000) break;
        }
        return rows;
      };
      const fetchOptional = async (table: string, orderCols: string[] = []) => {
        const rows: Record<string, any>[] = [];
        for (let offset = 0; ; offset += 1000) {
          let q = client.from(table).select("*");
          for (const col of orderCols) q = q.order(col);
          const { data, error } = await q.range(offset, offset + 999);
          if (error) return [];
          rows.push(...data);
          if (data.length < 1000) break;
        }
        return rows;
      };
      const [products, notes, stores, storeStock] = await Promise.all([
        fetchAll("products", "id"),
        fetchAll("product_private", "product_id"),
        fetchOptional("stores"),
        fetchOptional("store_stock", ["store_code", "gtin"]),
      ]);
      const byId = new Map(notes.map((n) => [n.product_id, n]));
      const storeNames = new Map(
        stores.map((s) => [
          s.code ?? s.store_code ?? s.id,
          s.name ?? s.title ?? s.code ?? s.store_code ?? s.id,
        ]),
      );
      const stockByGtin = new Map<
        string,
        {
          store_code: string;
          store_name: string;
          quantity: number;
          synced_at?: string;
        }[]
      >();
      for (const row of storeStock) {
        if (!row.gtin) continue;
        const list = stockByGtin.get(row.gtin) || [];
        list.push({
          store_code: row.store_code,
          store_name: storeNames.get(row.store_code) || row.store_code,
          quantity: Number(row.quantity) || 0,
          synced_at: row.synced_at,
        });
        stockByGtin.set(row.gtin, list);
      }
      output = products.map((p) => ({
        ...p,
        internal_note: byId.get(p.id)?.internal_note || "",
        tax_codes: byId.get(p.id)?.tax_codes || "",
        store_stocks: (p.gtin ? stockByGtin.get(p.gtin) : undefined) || [],
      }));
    } else {
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await client
          .from(resource)
          .select("*")
          .order("id")
          .range(offset, offset + 999);
        if (error) throw error;
        output.push(...data);
        if (data.length < 1000) break;
      }
    }
    return NextResponse.json(output, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
export async function POST(
  request: Request,
  { params }: { params: Promise<{ resource: string }> },
) {
  try {
    const { client } = await requireAdmin();
    const { resource } = await params;
    const body = await request.json();
    let record: unknown;
    if (resource === "orders") {
      const p = z
        .object({
          id: z.uuid(),
          status: z
            .enum(["Нове", "В обробці", "Відправлено", "Виконано", "Скасовано"])
            .optional(),
          payment_status: z.enum(["paid", "refunded"]).optional(),
          ttn: z.string().max(40).optional(),
        })
        .parse(body);
      const result = p.payment_status
        ? await client.rpc("set_manual_payment", {
            p_id: p.id,
            p_state: p.payment_status,
          })
        : await client.rpc("update_order_status", {
            p_id: p.id,
            p_status: p.status,
            p_ttn: p.ttn ?? null,
          });
      if (result.error) throw result.error;
      const { data, error } = await client
        .from("orders")
        .select("*")
        .eq("id", p.id)
        .single();
      if (error) throw error;
      return NextResponse.json(data);
    }
    if (resource === "reviews") {
      record = z.object({ id: z.uuid(), approved: z.boolean() }).parse(body);
    } else if (resource === "settings") {
      const keys = await integrationSecrets([
        "MONOBANK_TOKEN",
        "LIQPAY_PRIVATE_KEY",
        "LIQPAY_PUBLIC_KEY",
      ]);
      const parsed = z
        .object({ id: z.literal("store"), value: settingsSchema })
        .parse(body);
      const s = parsed.value;
      const issues = launchIssues(s);
      if (s.store_open && issues.length)
        return NextResponse.json(
          { message: "Перед відкриттям заповніть: " + issues.join("; ") },
          { status: 400 },
        );
      if (
        s.store_open &&
        ((s.mono && !keys.MONOBANK_TOKEN) ||
          (s.liqpay && !(keys.LIQPAY_PRIVATE_KEY && keys.LIQPAY_PUBLIC_KEY)))
      )
        return NextResponse.json(
          { message: "Увімкнена онлайн-оплата не має ключів на сервері." },
          { status: 400 },
        );
      record = parsed;
    } else {
      const schema = schemas[resource as keyof typeof schemas];
      if (!schema)
        return NextResponse.json({ message: "Не знайдено" }, { status: 404 });
      record = schema.parse(body);
      if (resource === "products") {
        const p = record as z.infer<typeof productSchema>;
        if (p.merchant_enabled && merchantIssues(p).length)
          return NextResponse.json(
            { message: "Для Google виправте: " + merchantIssues(p).join("; ") },
            { status: 400 },
          );
        const { internal_note, tax_codes, ...product } = p;
        const { data: saved, error: saveError } = await client.rpc(
          "save_catalog_product",
          {
            p_product: product,
            p_internal_note: internal_note,
            p_tax_codes: tax_codes,
          },
        );
        if (saveError) throw saveError;
        revalidateTag("catalog");
        return NextResponse.json(saved);
      }
    }
    const { data, error } =
      resource === "reviews"
        ? await client
            .from(resource)
            .update({ approved: (record as { approved: boolean }).approved })
            .eq("id", (record as { id: string }).id)
            .select()
            .single()
        : await client
            .from(resource)
            .upsert(record as never)
            .select()
            .single();
    if (error) throw error;
    if (["categories", "settings"].includes(resource)) {
      revalidateTag("catalog");
    }
    return NextResponse.json(data);
  } catch (e) {
    return errorResponse(e);
  }
}
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ resource: string }> },
) {
  try {
    const { client } = await requireAdmin();
    const { resource } = await params;
    if (!["products", "categories", "promocodes", "posts"].includes(resource))
      return NextResponse.json({ message: "Дія недоступна" }, { status: 400 });
    const { id } = z
      .object({ id: z.string().min(1).max(80) })
      .parse(await request.json());
    let archived = false;
    let r = await client.from(resource).delete().eq("id", id);
    if (resource === "products" && r.error?.code === "23503") {
      archived = true;
      r = await client.from(resource).update({ active: false }).eq("id", id);
    }
    if (r.error) throw r.error;
    if (["products", "categories"].includes(resource)) {
      revalidateTag("catalog");
    }
    return NextResponse.json({ ok: true, archived });
  } catch (e) {
    return errorResponse(e);
  }
}
