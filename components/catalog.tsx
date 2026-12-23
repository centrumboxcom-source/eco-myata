"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { categoryBranch } from "@/lib/product-admin";
import { searchScore } from "@/lib/search";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal, X, Search, ChevronRight } from "lucide-react";
import { type Product } from "@/lib/data";
import { useShop } from "@/lib/store";
import { useShopConfig } from "./shop-config";
import { inStock } from "@/lib/inventory";
import { ProductCard } from "./shop";
export default function Catalog({
  products,
  categories,
  initialCategory = "",
  hideHeading = false,
}: {
  hideHeading?: boolean;
  initialCategory?: string;
  products: Product[];
  categories: { id: string; name: string; parent_id?: string | null }[];
}) {
  const { commerce } = useShopConfig();
  const router = useRouter();
  const pathname = usePathname();
  const ceiling = Math.max(100, ...products.map((p) => Math.ceil(p.price)));
  const params = useSearchParams();
  const initialSelected = useMemo(() => {
    const paramCat = params.get("category");
    const raw = paramCat !== null ? paramCat : initialCategory || "";
    return raw ? raw.split(",").filter(Boolean) : [];
  }, [initialCategory, params]);
  const [page, setPage] = useState(() =>
    Math.max(1, Number(params.get("page")) || 1),
  );
  const [extraPages, setExtraPages] = useState(0);
  const [selectedCategories, setSelectedCategories] =
    useState<string[]>(initialSelected);
  const [expandedParents, setExpandedParents] = useState<string[]>(() =>
    initialSelected.length ? initialSelected : [],
  );
  const [catSearch, setCatSearch] = useState("");
  const [tags, setTags] = useState<string[]>(() => {
    const t = params.get("tags") || "";
    return t ? t.split(",").filter(Boolean) : [];
  });
  const [inStockOnly, setInStockOnly] = useState(
    () => params.get("stock") === "1",
  );
  const [min, setMin] = useState(() =>
    Math.max(0, Number(params.get("min")) || 0),
  );
  const [max, setMax] = useState(() =>
    params.get("max") ? Math.min(ceiling, Number(params.get("max"))) : ceiling,
  );
  const [sort, setSort] = useState(params.get("sort") || commerce.sort);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [query, setQuery] = useState(params.get("q") || "");
  const { favorites } = useShop();
  const urlTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const buildUrl = (overrides: {
    page?: number;
    categories?: string[];
    tags?: string[];
    stock?: boolean;
    min?: number;
    max?: number;
    sort?: string;
    q?: string;
  }) => {
    const next = new URLSearchParams();
    if (params.get("sale") === "1") next.set("sale", "1");
    if (params.get("favorites") === "1") next.set("favorites", "1");
    const nextCats = overrides.categories ?? selectedCategories;
    const defaultCats = initialCategory ? [initialCategory] : [];
    const catsChanged =
      nextCats.length !== defaultCats.length ||
      nextCats.some((c, i) => c !== defaultCats[i]);
    if (catsChanged) next.set("category", nextCats.join(","));
    const nextTags = overrides.tags ?? tags;
    if (nextTags.length) next.set("tags", nextTags.join(","));
    const nextStock = overrides.stock ?? inStockOnly;
    if (nextStock) next.set("stock", "1");
    const nextMin = overrides.min ?? min;
    if (nextMin > 0) next.set("min", String(nextMin));
    const nextMax = overrides.max ?? max;
    if (nextMax < ceiling) next.set("max", String(nextMax));
    const nextSort = overrides.sort ?? sort;
    if (nextSort && nextSort !== commerce.sort) next.set("sort", nextSort);
    const nextQ = overrides.q ?? query;
    if (nextQ.trim()) next.set("q", nextQ.trim());
    const nextPage = overrides.page ?? page;
    if (nextPage > 1) next.set("page", String(nextPage));
    const qs = next.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };

  const pushStateUrl = (
    overrides: Parameters<typeof buildUrl>[0],
    replace = false,
  ) => {
    const url = buildUrl(overrides);
    if (replace) router.replace(url, { scroll: false });
    else router.push(url, { scroll: false });
  };

  useEffect(() => {
    setQuery(params.get("q") || "");
    const paramCat = params.get("category");
    const raw = paramCat !== null ? paramCat : initialCategory || "";
    const next = raw ? raw.split(",").filter(Boolean) : [];
    setSelectedCategories(next);
    if (next.length) {
      setExpandedParents((prev) => Array.from(new Set([...prev, ...next])));
    }
    const rawTags = params.get("tags") || "";
    setTags(rawTags ? rawTags.split(",").filter(Boolean) : []);
    setInStockOnly(params.get("stock") === "1");
    setMin(Math.max(0, Number(params.get("min")) || 0));
    setMax(
      params.get("max")
        ? Math.min(ceiling, Number(params.get("max")))
        : ceiling,
    );
    setSort(params.get("sort") || commerce.sort);
    setPage(Math.max(1, Number(params.get("page")) || 1));
    setExtraPages(0);
  }, [params, initialCategory, commerce.sort, ceiling]);
  const sale = params.get("sale") === "1",
    onlyFavorites = params.get("favorites") === "1";

  const dietaryOptions = [
    { id: "vehan", label: "Веган" },
    { id: "bez-hliutenu", label: "Без глютену" },
    { id: "bez-tsukru", label: "Без цукру" },
    { id: "proteinovi", label: "Протеїнові" },
    { id: "bez-laktozy", label: "Без лактози" },
  ];
  const hiddenSidebarIds = new Set([
    "zamorozka-ovochi",
    "bez-hliutenu",
    "bez-tsukru",
    "proteinovi",
    "bez-laktozy",
  ]);

  const categoryCounts = useMemo(() => {
    const direct = new Map<string, number>();
    for (const p of products) {
      const seen = new Set<string>();
      if (p.category) seen.add(p.category);
      if (p.category_ids) {
        for (const id of p.category_ids) seen.add(id);
      }
      for (const id of seen) direct.set(id, (direct.get(id) || 0) + 1);
    }
    const branchCounts = new Map<string, number>();
    for (const c of categories) {
      const branch = categoryBranch(categories, c.id);
      let count = 0;
      for (const p of products) {
        if (
          branch.includes(p.category) ||
          p.category_ids?.some((id) => branch.includes(id))
        ) {
          count++;
        }
      }
      branchCounts.set(c.id, count);
    }
    return branchCounts;
  }, [products, categories]);

  const rootCategories = useMemo(
    () =>
      categories.filter(
        (c) =>
          !c.parent_id &&
          !hiddenSidebarIds.has(c.id) &&
          (categoryCounts.get(c.id) || 0) > 0,
      ),
    [categories, categoryCounts],
  );

  const selectedBranches = useMemo(
    () => selectedCategories.map((id) => categoryBranch(categories, id)),
    [selectedCategories, categories],
  );

  const filtered = useMemo(
    () =>
      products
        .filter(
          (p) =>
            (selectedBranches.length === 0 ||
              selectedBranches.some((branch) =>
                branch.some(
                  (id) => p.category === id || p.category_ids?.includes(id),
                ),
              )) &&
            (!commerce.hide_unavailable || inStock(p)) &&
            (!inStockOnly || inStock(p)) &&
            p.price >= min &&
            p.price <= max &&
            tags.every((t) => {
              const opt = dietaryOptions.find((d) => d.id === t || d.label === t);
              return (
                p.tags.includes(t) ||
                (opt
                  ? p.category === opt.id ||
                    p.category_ids?.includes(opt.id) ||
                    p.tags.includes(opt.label)
                  : false)
              );
            }) &&
            (!sale || !!p.old_price) &&
            (!onlyFavorites || favorites.includes(p.id)) &&
            searchScore(p, query) > 0,
        )
        .sort((a, b) =>
          sort === "asc"
            ? a.price - b.price
            : sort === "desc"
              ? b.price - a.price
              : sort === "new"
                ? (b.created_at || b.id).localeCompare(a.created_at || a.id)
                : Number(b.featured) - Number(a.featured),
        ),
    [
      products,
      commerce.hide_unavailable,
      inStockOnly,
      selectedBranches,
      min,
      max,
      tags,
      sale,
      onlyFavorites,
      favorites,
      query,
      sort,
    ],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / commerce.page_size));
  const currentPage = Math.min(page, pages);
  const startIdx = (currentPage - 1) * commerce.page_size;
  const endIdx = Math.min(
    filtered.length,
    (currentPage + extraPages) * commerce.page_size,
  );
  const hasMore = endIdx < filtered.length;
  const goToPage = (nextPage: number) => {
    setPage(nextPage);
    setExtraPages(0);
    pushStateUrl({ page: nextPage });
    window.scrollTo({ top: 180, behavior: "smooth" });
  };
  const pageItems: (number | "...")[] = [];
  if (pages <= 7) {
    for (let i = 1; i <= pages; i++) pageItems.push(i);
  } else {
    pageItems.push(1);
    if (currentPage > 3) pageItems.push("...");
    const from = Math.max(2, currentPage - 1);
    const to = Math.min(pages - 1, currentPage + 1);
    for (let i = from; i <= to; i++) pageItems.push(i);
    if (currentPage < pages - 2) pageItems.push("...");
    pageItems.push(pages);
  }
  const toggleCategory = (id: string) => {
    const next = selectedCategories.includes(id)
      ? selectedCategories.filter((x) => x !== id)
      : [...selectedCategories, id];
    setSelectedCategories(next);
    setPage(1);
    setExtraPages(0);
    pushStateUrl({ categories: next, page: 1 });
  };
  const toggleExpand = (id: string) => {
    setExpandedParents((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };
  const reset = () => {
    setSelectedCategories([]);
    setTags([]);
    setInStockOnly(false);
    setMin(0);
    setMax(ceiling);
    setQuery("");
    setCatSearch("");
    setPage(1);
    setExtraPages(0);
    pushStateUrl({
      categories: [],
      tags: [],
      stock: false,
      min: 0,
      max: ceiling,
      q: "",
      page: 1,
    });
  };
  return (
    <>
      {!hideHeading && (
        <h1 className="page-title">
          {onlyFavorites
            ? "Ваше обране"
            : sale
              ? "Приємні пропозиції"
              : selectedCategories.length === 1
                ? categories.find((c) => c.id === selectedCategories[0])?.name ||
                  "Крамниця природної користі"
                : selectedCategories.length > 1
                  ? `Обрано категорій: ${selectedCategories.length}`
                  : "Крамниця природної користі"}
        </h1>
      )}
      <p className="page-description">
        Прості інгредієнти. Справжній смак. Оберіть своє.
      </p>
      <div className="catalog-layout">
        {filtersOpen && (
          <div
            className="mobile-filter-backdrop mobile-only"
            onClick={() => setFiltersOpen(false)}
          />
        )}
        <aside className={"catalog-filters " + (filtersOpen ? "open" : "")}>
          <div className="mobile-filter-head mobile-only">
            <span className="mobile-filter-handle" />
            <div className="mobile-filter-title-row">
              <strong>Фільтри</strong>
              <button
                type="button"
                className="icon-button"
                aria-label="Закрити фільтри"
                onClick={() => setFiltersOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
          </div>
          <div className="catalog-filters-scroll">
          <div className="filter-group">
            <div className="filter-group-head">
              <h3>Категорії</h3>
              {selectedCategories.length > 0 && (
                <button
                  type="button"
                  className="filter-clear-btn"
                  onClick={() => {
                    setSelectedCategories([]);
                    setPage(1);
                    setExtraPages(0);
                    pushStateUrl({ categories: [], page: 1 });
                  }}
                >
                  Усі ({selectedCategories.length})
                </button>
              )}
            </div>
            <div className="filter-cat-search">
              <Search size={14} />
              <input
                type="search"
                value={catSearch}
                onChange={(e) => setCatSearch(e.target.value)}
                placeholder="Пошук категорії…"
                aria-label="Пошук категорії"
              />
            </div>
            <div className="filter-tree">
              {rootCategories
                .filter((root) => {
                  if (!catSearch.trim()) return true;
                  const term = catSearch.toLowerCase();
                  const children = categories.filter(
                    (x) => x.parent_id === root.id,
                  );
                  return (
                    root.name.toLowerCase().includes(term) ||
                    children.some((x) => x.name.toLowerCase().includes(term))
                  );
                })
                .map((root) => {
                  const term = catSearch.trim().toLowerCase();
                  const children = categories.filter(
                    (x) =>
                      x.parent_id === root.id &&
                      (categoryCounts.get(x.id) || 0) > 0 &&
                      (!term ||
                        root.name.toLowerCase().includes(term) ||
                        x.name.toLowerCase().includes(term)),
                  );
                  const hasSelectedChild = children.some((x) =>
                    selectedCategories.includes(x.id),
                  );
                  const isExpanded =
                    !!term ||
                    expandedParents.includes(root.id) ||
                    selectedCategories.includes(root.id) ||
                    hasSelectedChild;
                  return (
                    <div key={root.id} className="filter-tree-node">
                      <div className="filter-tree-row">
                        <label>
                          <input
                            type="checkbox"
                            checked={selectedCategories.includes(root.id)}
                            onChange={() => toggleCategory(root.id)}
                          />
                          <span>{root.name}</span>
                          <small>{categoryCounts.get(root.id) || 0}</small>
                        </label>
                        {children.length > 0 && (
                          <button
                            type="button"
                            className="filter-expand-btn"
                            aria-label={"Підкатегорії " + root.name}
                            onClick={() => toggleExpand(root.id)}
                          >
                            <ChevronRight
                              size={14}
                              style={{
                                transform: isExpanded
                                  ? "rotate(90deg)"
                                  : undefined,
                              }}
                            />
                          </button>
                        )}
                      </div>
                      {isExpanded && children.length > 0 && (
                        <div className="filter-tree-children">
                          {children.map((sub) => (
                            <label key={sub.id}>
                              <input
                                type="checkbox"
                                checked={selectedCategories.includes(sub.id)}
                                onChange={() => toggleCategory(sub.id)}
                              />
                              <span>{sub.name}</span>
                              <small>{categoryCounts.get(sub.id) || 0}</small>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
          <div className="filter-group">
            <h3>Наявність та дієта</h3>
            <label>
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => {
                  const val = e.target.checked;
                  setInStockOnly(val);
                  setPage(1);
                  setExtraPages(0);
                  pushStateUrl({ stock: val, page: 1 });
                }}
              />
              <span>Тільки в наявності</span>
            </label>
            {dietaryOptions.map((opt) => (
              <label key={opt.id}>
                <input
                  type="checkbox"
                  checked={tags.includes(opt.id)}
                  onChange={() => {
                    const next = tags.includes(opt.id)
                      ? tags.filter((x) => x !== opt.id)
                      : [...tags, opt.id];
                    setTags(next);
                    setPage(1);
                    setExtraPages(0);
                    pushStateUrl({ tags: next, page: 1 });
                  }}
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
          <div className="filter-group">
            <h3>Ціна, ₴</h3>
            <div className="price-inputs">
              <input
                aria-label="Мінімальна ціна"
                type="number"
                min={0}
                max={max}
                value={min}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setMin(val);
                  setPage(1);
                  setExtraPages(0);
                  if (urlTimer.current) clearTimeout(urlTimer.current);
                  urlTimer.current = setTimeout(
                    () => pushStateUrl({ min: val, page: 1 }, true),
                    350,
                  );
                }}
              />
              <input
                aria-label="Максимальна ціна"
                type="number"
                min={min}
                max={ceiling}
                value={max}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setMax(val);
                  setPage(1);
                  setExtraPages(0);
                  if (urlTimer.current) clearTimeout(urlTimer.current);
                  urlTimer.current = setTimeout(
                    () => pushStateUrl({ max: val, page: 1 }, true),
                    350,
                  );
                }}
              />
            </div>
            <input
              aria-label="Верхня межа ціни"
              type="range"
              min={0}
              max={ceiling}
              value={max}
              onChange={(e) => setMax(Number(e.target.value))}
            />
          </div>
          <button
            type="button"
            onClick={reset}
            className="text-button desktop-only"
          >
            Скинути всі фільтри
          </button>
          </div>
          <div className="mobile-filter-footer mobile-only">
            <button type="button" className="button outline" onClick={reset}>
              Скинути
            </button>
            <button
              type="button"
              className="button"
              onClick={() => setFiltersOpen(false)}
            >
              Показати ({filtered.length})
            </button>
          </div>
        </aside>
        <div className="catalog-products">
          {(selectedCategories.length > 0 ||
            tags.length > 0 ||
            inStockOnly) && (
            <div className="active-filter-chips">
              {selectedCategories.map((id) => {
                const name = categories.find((c) => c.id === id)?.name || id;
                return (
                  <button
                    key={id}
                    type="button"
                    className="filter-chip"
                    onClick={() => toggleCategory(id)}
                  >
                    {name} <X size={13} />
                  </button>
                );
              })}
              {inStockOnly && (
                <button
                  type="button"
                  className="filter-chip"
                  onClick={() => {
                    setInStockOnly(false);
                    setPage(1);
                    setExtraPages(0);
                    pushStateUrl({ stock: false, page: 1 });
                  }}
                >
                  Тільки в наявності <X size={13} />
                </button>
              )}
              {tags.map((id) => {
                const label =
                  dietaryOptions.find((d) => d.id === id)?.label || id;
                return (
                  <button
                    key={id}
                    type="button"
                    className="filter-chip"
                    onClick={() => {
                      const next = tags.filter((x) => x !== id);
                      setTags(next);
                      setPage(1);
                      setExtraPages(0);
                      pushStateUrl({ tags: next, page: 1 });
                    }}
                  >
                    {label} <X size={13} />
                  </button>
                );
              })}
            </div>
          )}
          <div className="catalog-toolbar">
            <span>{filtered.length} товарів</span>
            <button
              className="mobile-only filter-toggle"
              onClick={() => setFiltersOpen(!filtersOpen)}
            >
              <SlidersHorizontal size={15} /> Фільтри
            </button>
            <select
              aria-label="Сортування"
              value={sort}
              onChange={(e) => {
                const next = e.target.value;
                setSort(next);
                setPage(1);
                setExtraPages(0);
                pushStateUrl({ sort: next, page: 1 });
              }}
            >
              <option value="popular">За популярністю</option>
              <option value="asc">Від дешевих до дорогих</option>
              <option value="desc">Від дорогих до дешевих</option>
              <option value="new">Спочатку новинки</option>
            </select>
          </div>
          <div
            className="search"
            style={{ maxWidth: "none", marginBottom: 20 }}
          >
            <Search size={17} />
            <input
              aria-label="Пошук у каталозі"
              value={query}
              onChange={(e) => {
                const val = e.target.value;
                setQuery(val);
                setPage(1);
                setExtraPages(0);
                if (urlTimer.current) clearTimeout(urlTimer.current);
                urlTimer.current = setTimeout(
                  () => pushStateUrl({ q: val, page: 1 }, true),
                  350,
                );
              }}
              placeholder="Шукати в каталозі…"
            />
          </div>
          {filtered.length ? (
            <>
              <div className="product-grid">
                {filtered.slice(startIdx, endIdx).map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
              {pages > 1 && (
                <div className="catalog-pager-wrap">
                  {hasMore && (
                    <button
                      type="button"
                      className="button outline load-more-btn"
                      onClick={() => setExtraPages((n) => n + 1)}
                    >
                      Завантажити ще (
                      {Math.min(
                        commerce.page_size,
                        filtered.length - endIdx,
                      )}
                      )
                    </button>
                  )}
                  <nav
                    className="catalog-pagination"
                    aria-label="Сторінки каталогу"
                  >
                    <button
                      type="button"
                      className="page-nav-btn"
                      disabled={currentPage === 1}
                      onClick={() => goToPage(currentPage - 1)}
                      aria-label="Попередня сторінка"
                    >
                      ‹
                    </button>
                    {pageItems.map((item, idx) =>
                      item === "..." ? (
                        <span key={"dots-" + idx} className="page-dots">
                          …
                        </span>
                      ) : (
                        <button
                          key={item}
                          type="button"
                          className={
                            "page-num-btn" +
                            (item === currentPage ? " active" : "")
                          }
                          onClick={() => goToPage(item)}
                        >
                          {item}
                        </button>
                      ),
                    )}
                    <button
                      type="button"
                      className="page-nav-btn"
                      disabled={currentPage === pages}
                      onClick={() => goToPage(currentPage + 1)}
                      aria-label="Наступна сторінка"
                    >
                      ›
                    </button>
                  </nav>
                  <span className="catalog-pager-info">
                    Показано {startIdx + 1}–{endIdx} з {filtered.length} товарів
                  </span>
                </div>
              )}
            </>
          ) : (
            <div className="empty-state">
              <Search size={40} />
              <h3>Нічого не знайшлося</h3>
              <p>Спробуйте іншу назву або змініть фільтри.</p>
              <button className="button" onClick={reset}>
                Скинути фільтри
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
