"use client";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { Pencil, Copy, ExternalLink, Download, Trash2 } from "lucide-react";
import { money } from "@/lib/data";
import { csvDownload } from "@/lib/csv";
import { categoryBranch } from "@/lib/product-admin";
import AdminPagination from "./admin-pagination";
type Row = Record<string, any>;
export default function Products({
  products,
  categories,
  onEdit,
  onDuplicate,
  onRemove,
  onBulk,
  busy,
  productsLoading = false,
  serverPaged = false,
  onRefresh,
  onTotalChange,
}: {
  products: Row[];
  categories: Row[];
  onEdit: (p: Row) => void;
  onDuplicate: (p: Row) => void;
  onRemove: (p: Row) => void;
  onBulk: (ids: string[], changes: Row) => Promise<void>;
  busy: boolean;
  productsLoading?: boolean;
  serverPaged?: boolean;
  onRefresh: () => void;
  onTotalChange?: (total: number) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(() => (serverPaged ? sp.get("q") || "" : "")),
    deferredQ = useDeferredValue(q),
    [category, setCategory] = useState(() =>
      serverPaged ? sp.get("category") || "" : "",
    ),
    [visibility, setVisibility] = useState(() =>
      serverPaged ? sp.get("visibility") || "published" : "",
    ),
    [stock, setStock] = useState(() =>
      serverPaged ? sp.get("stock") || "" : "",
    ),
    [sort, setSort] = useState(() =>
      serverPaged ? sp.get("sort") || "new" : "new",
    ),
    [selected, setSelected] = useState<string[]>([]),
    [page, setPage] = useState(() =>
      serverPaged ? Math.max(0, Number(sp.get("page")) || 0) : 0,
    ),
    [pageSize, setPageSize] = useState(() =>
      serverPaged
        ? Math.min(100, Math.max(10, Number(sp.get("pageSize")) || 25))
        : 25,
    ),
    [action, setAction] = useState(""),
    [target, setTarget] = useState(""),
    [serverItems, setServerItems] = useState<Row[]>([]),
    [serverTotal, setServerTotal] = useState(0),
    [serverLoading, setServerLoading] = useState(() => serverPaged),
    [highlightId, setHighlightId] = useState(""),
    [refreshTick, setRefreshTick] = useState(0);
  const urlTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pushUrl = (
    overrides: {
      page?: number;
      pageSize?: number;
      q?: string;
      category?: string;
      visibility?: string;
      stock?: string;
      sort?: string;
    },
    replace = false,
  ) => {
    if (!serverPaged) return;
    const next = new URLSearchParams();
    const nq = (overrides.q ?? q).trim();
    if (nq) next.set("q", nq);
    const ncat = overrides.category ?? category;
    if (ncat) next.set("category", ncat);
    const nvis = overrides.visibility ?? visibility;
    if (nvis && nvis !== "published") next.set("visibility", nvis);
    const nstk = overrides.stock ?? stock;
    if (nstk) next.set("stock", nstk);
    const nsort = overrides.sort ?? sort;
    if (nsort && nsort !== "new") next.set("sort", nsort);
    const nps = overrides.pageSize ?? pageSize;
    if (nps !== 25) next.set("pageSize", String(nps));
    const np = overrides.page ?? page;
    if (np > 0) next.set("page", String(np));
    const qs = next.toString();
    const url = qs ? `${pathname}?${qs}` : pathname;
    if (replace) router.replace(url, { scroll: false });
    else router.push(url, { scroll: false });
  };

  useEffect(() => {
    if (!serverPaged) return;
    setQ(sp.get("q") || "");
    setCategory(sp.get("category") || "");
    setVisibility(sp.get("visibility") || "published");
    setStock(sp.get("stock") || "");
    setSort(sp.get("sort") || "new");
    setPage(Math.max(0, Number(sp.get("page")) || 0));
    setPageSize(Math.min(100, Math.max(10, Number(sp.get("pageSize")) || 25)));
  }, [serverPaged, sp]);

  useEffect(() => {
    if (!serverPaged) return;
    const ctrl = new AbortController();
    const params = new URLSearchParams({
      paged: "1",
      page: String(page),
      pageSize: String(pageSize),
      q: deferredQ,
      category,
      visibility,
      stock,
      sort,
    });
    const cacheKey = "admin_products_cache:" + params.toString();
    let hasFreshCache = false;
    try {
      const raw = sessionStorage.getItem(cacheKey);
      if (raw) {
        const cached = JSON.parse(raw);
        if (Array.isArray(cached?.items)) {
          setServerItems(cached.items);
          setServerTotal(Number(cached.total) || 0);
          setServerLoading(false);
          if (refreshTick === 0 && Date.now() - (cached.ts || 0) < 120000) {
            hasFreshCache = true;
          }
        }
      }
    } catch {}

    if (hasFreshCache) return () => ctrl.abort();

    setServerLoading(true);
    fetch("/api/admin/products?" + params.toString(), { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("fetch"))))
      .then((d) => {
        if (Array.isArray(d?.items)) {
          setServerItems(d.items);
          setServerTotal(Number(d.total) || 0);
          try {
            sessionStorage.setItem(
              cacheKey,
              JSON.stringify({
                items: d.items,
                total: Number(d.total) || 0,
                ts: Date.now(),
              }),
            );
          } catch {}
        }
      })
      .catch((e) => {
        if (e?.name !== "AbortError") setServerItems([]);
      })
      .finally(() => setServerLoading(false));
    return () => ctrl.abort();
  }, [
    serverPaged,
    page,
    pageSize,
    deferredQ,
    category,
    visibility,
    stock,
    sort,
    refreshTick,
  ]);

  useEffect(() => {
    if (!serverPaged || !serverItems.length) return;
    try {
      const raw = sessionStorage.getItem("admin_products_return");
      if (!raw) return;
      const ret = JSON.parse(raw);
      if (!ret?.productId) return;
      sessionStorage.removeItem("admin_products_return");
      setHighlightId(ret.productId);
      requestAnimationFrame(() => {
        const el = document.querySelector(
          `[data-product-id="${CSS.escape(ret.productId)}"]`,
        );
        if (el) {
          el.scrollIntoView({ block: "center", behavior: "instant" });
        } else if (typeof ret.scrollY === "number") {
          window.scrollTo({ top: ret.scrollY, behavior: "instant" });
        }
      });
      const timer = setTimeout(() => setHighlightId(""), 2500);
      return () => clearTimeout(timer);
    } catch {}
  }, [serverPaged, serverItems]);
  const selectedBranch = useMemo(
    () => (category ? categoryBranch(categories as any, category) : []),
    [categories, category],
  );
  const filtered = useMemo(
    () =>
      products
        .filter(
          (p) =>
            (p.name + " " + (p.sku || "") + " " + (p.gtin || "") + " " + p.id)
              .toLowerCase()
              .includes(deferredQ.toLowerCase()) &&
            (!category ||
              selectedBranch.includes(p.category) ||
              p.category_ids?.some((id: string) =>
                selectedBranch.includes(id),
              )) &&
            (!visibility ||
              (visibility === "discontinued"
                ? p.discontinued === true
                : visibility === "draft"
                  ? p.active === false && !p.discontinued
                  : p.active !== false && !p.discontinued)) &&
            (!stock ||
              (stock === "out"
                ? p.available === false ||
                  (p.track_stock !== false && p.stock === 0)
                : p.track_stock !== false && p.stock > 0 && p.stock <= 5)),
        )
        .sort((a, b) =>
          sort === "asc"
            ? a.price - b.price
            : sort === "desc"
              ? b.price - a.price
              : sort === "name"
                ? a.name.localeCompare(b.name, "uk")
                : (b.created_at || b.id).localeCompare(a.created_at || a.id),
        ),
    [products, deferredQ, category, selectedBranch, visibility, stock, sort],
  );
  const totalCount = serverPaged ? serverTotal : filtered.length;
  useEffect(() => {
    onTotalChange?.(totalCount);
  }, [totalCount, onTotalChange]);
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(page, totalPages - 1);
  const rows = serverPaged
    ? serverItems
    : filtered.slice(
        currentPage * pageSize,
        currentPage * pageSize + pageSize,
      );
  const isLoadingList = serverPaged ? serverLoading : productsLoading;
  const change = (fn: () => void) => {
    fn();
    setPage(0);
  };
  return (
    <div className="admin-panel">
      <div className="product-list-tools">
        <input
          placeholder="Пошук за назвою, артикулом або кодом"
          value={q}
          onChange={(e) => {
            const val = e.target.value;
            change(() => setQ(val));
            if (urlTimer.current) clearTimeout(urlTimer.current);
            urlTimer.current = setTimeout(
              () => pushUrl({ q: val, page: 0 }, true),
              300,
            );
          }}
        />
        <button
          className="button outline"
          onClick={() => {
            onRefresh();
            setRefreshTick((t) => t + 1);
          }}
          disabled={busy}
        >
          Оновити
        </button>
        <button
          className="button outline"
          onClick={() =>
            csvDownload("products", [
              [
                "ID",
                "Артикул",
                "Назва",
                "Категорія",
                "Ціна",
                "Залишок",
                "Опубліковано",
              ],
              ...filtered.map((p) => [
                p.id,
                p.sku,
                p.name,
                categories.find((c) => c.id === p.category)?.name,
                p.price,
                p.stock,
                p.active !== false ? "Так" : "Ні",
              ]),
            ])
          }
        >
          <Download size={15} /> CSV
        </button>
      </div>
      <div className="product-list-filters">
        <select
          value={category}
          onChange={(e) => {
            const val = e.target.value;
            change(() => setCategory(val));
            pushUrl({ category: val, page: 0 });
          }}
        >
          <option value="">Усі категорії</option>
          {categories.map((c) => (
            <option value={c.id} key={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={visibility}
          onChange={(e) => {
            const val = e.target.value;
            change(() => setVisibility(val));
            pushUrl({ visibility: val, page: 0 });
          }}
        >
          <option value="published">Опубліковано</option>
          <option value="draft">Неактивні (нові / повернулись)</option>
          <option value="discontinued">Вийшли з обігу</option>
          <option value="all">Будь-яка видимість</option>
        </select>
        <select
          value={stock}
          onChange={(e) => {
            const val = e.target.value;
            change(() => setStock(val));
            pushUrl({ stock: val, page: 0 });
          }}
        >
          <option value="">Усі запаси</option>
          <option value="out">Недоступні</option>
          <option value="low">Закінчуються (до 5)</option>
        </select>
        <select
          value={sort}
          onChange={(e) => {
            const val = e.target.value;
            change(() => setSort(val));
            pushUrl({ sort: val, page: 0 });
          }}
        >
          <option value="new">Нові спочатку</option>
          <option value="name">За назвою</option>
          <option value="asc">Ціна ↑</option>
          <option value="desc">Ціна ↓</option>
        </select>
      </div>
      {selected.length > 0 && (
        <div className="bulk-toolbar">
          <b>Обрано: {selected.length}</b>
          <select value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="">Оберіть дію</option>
            <option value="publish">Опублікувати</option>
            <option value="draft">У неактивні (на перевірку)</option>
            <option value="discontinue">Списати (вийшли з обігу)</option>
            <option value="feature">Додати до хітів</option>
            <option value="unfeature">Прибрати з хітів</option>
            <option value="category">Змінити головну категорію</option>
          </select>
          {action === "category" && (
            <select value={target} onChange={(e) => setTarget(e.target.value)}>
              <option value="">Категорія</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <button
            className="button"
            disabled={busy || !action || (action === "category" && !target)}
            onClick={async () => {
              await onBulk(
                selected,
                action === "category"
                  ? { category: target }
                  : action === "publish"
                    ? { active: true, discontinued: false }
                    : action === "draft"
                      ? { active: false, discontinued: false }
                      : action === "discontinue"
                        ? { active: false, discontinued: true }
                        : { featured: action === "feature" },
              );
              setSelected([]);
              setRefreshTick((t) => t + 1);
            }}
          >
            Застосувати
          </button>
          <button onClick={() => setSelected([])}>Скинути</button>
        </div>
      )}
      <div className="table-scroll">
        <table className="admin-table product-table">
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label="Обрати сторінку"
                  checked={
                    rows.length > 0 &&
                    rows.every((p) => selected.includes(p.id))
                  }
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...new Set([...selected, ...rows.map((p) => p.id)])]
                        : selected.filter(
                            (id) => !rows.some((p) => p.id === id),
                          ),
                    )
                  }
                />
              </th>
              <th>Товар</th>
              <th>Ціна</th>
              <th>Запаси</th>
              <th>Видимість</th>
              <th>Дії</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr
                key={p.id}
                data-product-id={p.id}
                className={
                  highlightId === p.id ? "product-row-highlight" : undefined
                }
              >
                <td>
                  <input
                    type="checkbox"
                    aria-label={"Обрати " + p.name}
                    checked={selected.includes(p.id)}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked
                          ? [...selected, p.id]
                          : selected.filter((id) => id !== p.id),
                      )
                    }
                  />
                </td>
                <td>
                  <button
                    className="product-table-name"
                    onClick={() => onEdit(p)}
                  >
                    <Image
                      src={p.image || "/images/no-photo.svg"}
                      alt=""
                      width={48}
                      height={48}
                    />
                    <span>
                      {p.name}
                      <small>
                        {p.sku || p.gtin || p.id}
                        {p.variant_label ? " · " + p.variant_label : ""}
                      </small>
                    </span>
                  </button>
                </td>
                <td>
                  {money(p.price)}
                  {p.old_price > p.price && (
                    <small>
                      <del>{money(p.old_price)}</del>
                    </small>
                  )}
                </td>
                <td>
                  {p.available === false
                    ? "Недоступний"
                    : p.track_stock === false
                      ? "Без обліку"
                      : p.stock + " шт."}
                  {Array.isArray(p.store_stocks) && p.store_stocks.length > 0 && (
                    <small className="store-stock-list">
                      {p.store_stocks
                        .map(
                          (s: {
                            store_code: string;
                            store_name?: string;
                            quantity: number;
                          }) => `${s.store_name || s.store_code}: ${s.quantity}`,
                        )
                        .join(" · ")}
                    </small>
                  )}
                </td>
                <td>
                  <span
                    className={
                      "catalog-status " +
                      (p.discontinued
                        ? "discontinued"
                        : p.active === false
                          ? "draft"
                          : "")
                    }
                  >
                    {p.discontinued
                      ? "Вийшов з обігу"
                      : p.active === false
                        ? "Неактивний"
                        : "Опубліковано"}
                  </span>
                  {p.featured && <small>Хіт продажу</small>}
                </td>
                <td>
                  <div className="row-actions">
                    <button
                      className="icon-button"
                      title="Редагувати"
                      onClick={() => onEdit(p)}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      className="icon-button"
                      title="Дублювати"
                      onClick={() => onDuplicate(p)}
                    >
                      <Copy size={15} />
                    </button>
                    {p.active !== false && (
                      <a
                        className="icon-button"
                        href={"/product/" + p.slug}
                        target="_blank"
                        rel="noreferrer"
                        title="Відкрити"
                      >
                        <ExternalLink size={15} />
                      </a>
                    )}
                    <button
                      className="icon-button"
                      title="Видалити"
                      aria-label={"Видалити " + p.name}
                      onClick={() => onRemove(p)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && (
        <div className="editor-empty">
          {isLoadingList
            ? "Завантаження товарів…"
            : "Товарів за цими умовами не знайдено."}
        </div>
      )}
      <AdminPagination
        total={totalCount}
        page={currentPage}
        pageSize={pageSize}
        pageSizes={[25, 50, 100]}
        onPageChange={(nextPage) => {
          setPage(nextPage);
          pushUrl({ page: nextPage });
        }}
        onPageSizeChange={(nextSize) => {
          setPageSize(nextSize);
          setPage(0);
          pushUrl({ pageSize: nextSize, page: 0 });
        }}
      />
    </div>
  );
}
