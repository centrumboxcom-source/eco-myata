"use client";
import { useDeferredValue, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RefreshCw } from "lucide-react";
import AdminPagination from "./admin-pagination";

type SyncRow = {
  id: number;
  store_code: string;
  store_name: string;
  gtin: string;
  product_id: string | null;
  product_name: string;
  old_qty: number | null;
  new_qty: number;
  delta: number;
  event_type: "sale" | "restock" | "reactivated" | "new_gtin" | "removed";
  created_at: string;
};

type SyncResponse = {
  items: SyncRow[];
  total: number;
  page: number;
  pageSize: number;
  lastSyncedAt: string | null;
  stores: { code: string; name: string }[];
  summary: {
    total24h: number;
    sales24h: number;
    restocks24h: number;
    reactivated24h: number;
    newGtin24h: number;
  };
  migrationMissing?: boolean;
};

const fmtQty = (v: number, unit: string) => {
  const n = Number(Number(v).toFixed(3));
  return `${n} ${unit}`;
};

const fmtDelta = (v: number, unit: string) => {
  const n = Number(Number(v).toFixed(3));
  return `${n > 0 ? `+${n}` : n} ${unit}`;
};

const EVENT_LABELS: Record<SyncRow["event_type"], { label: string; cls: string }> = {
  sale: { label: "Продаж / списання", cls: "is-refunded" },
  restock: { label: "Надходження", cls: "is-paid" },
  reactivated: { label: "Повернувся з обігу", cls: "is-pending" },
  new_gtin: { label: "Новий штрих-код", cls: "" },
  removed: { label: "Видалено зі складу", cls: "is-refunded" },
};

export default function AdminSyncLog({
  demo,
  onOpenProduct,
}: {
  demo: boolean;
  onOpenProduct: (productId: string) => void;
}) {
  const sp = useSearchParams();
  const [q, setQ] = useState(() => sp.get("q") || "");
  const deferredQ = useDeferredValue(q);
  const [store, setStore] = useState(() => sp.get("store") || "");
  const [event, setEvent] = useState(() => sp.get("event") || "");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [tick, setTick] = useState(0);
  const [loading, setLoading] = useState(!demo);
  const [error, setError] = useState("");
  const [data, setData] = useState<SyncResponse>({
    items: [],
    total: 0,
    page: 0,
    pageSize: 50,
    lastSyncedAt: null,
    stores: [],
    summary: {
      total24h: 0,
      sales24h: 0,
      restocks24h: 0,
      reactivated24h: 0,
      newGtin24h: 0,
    },
  });

  useEffect(() => {
    if (demo) return;
    const ctrl = new AbortController();
    setLoading(true);
    setError("");
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      store,
      event,
      q: deferredQ,
    });
    fetch("/api/admin/sync-log?" + params.toString(), { signal: ctrl.signal })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.message || "Помилка завантаження");
        return d as SyncResponse;
      })
      .then((d) => setData(d))
      .catch((e) => {
        if (e?.name !== "AbortError") setError((e as Error).message);
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [demo, page, pageSize, store, event, deferredQ, tick]);

  const change = (fn: () => void) => {
    fn();
    setPage(0);
  };

  return (
    <div className="admin-panel" style={{ display: "grid", gap: 16 }}>
      {data.migrationMissing && (
        <p className="notice">
          Потрібно виконати міграцію <code>008_store_stock_log.sql</code> у
          Supabase SQL Editor, щоб почати запис змін синхронізації.
        </p>
      )}
      <div className="admin-stats">
        <div className="stat-card">
          <span>Змін за 24 год</span>
          <strong>{data.summary.total24h}</strong>
          <small>
            {data.lastSyncedAt
              ? "Остання синхр.: " +
                new Date(data.lastSyncedAt).toLocaleString("uk-UA", {
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "Очікує синхронізацію"}
          </small>
        </div>
        <div className="stat-card">
          <span>Продажів / списань</span>
          <strong>{data.summary.sales24h}</strong>
          <small>Зменшення залишку</small>
        </div>
        <div className="stat-card">
          <span>Надходжень</span>
          <strong>{data.summary.restocks24h}</strong>
          <small>Поповнення складу</small>
        </div>
        <div className="stat-card">
          <span>Повернулось з обігу</span>
          <strong>{data.summary.reactivated24h}</strong>
          <small>У неактивні на перевірку</small>
        </div>
      </div>

      <div className="product-list-tools">
        <input
          placeholder="Пошук за назвою товару або штрих-кодом (GTIN)"
          value={q}
          onChange={(e) => change(() => setQ(e.target.value))}
        />
        <button
          className="button outline"
          type="button"
          disabled={loading}
          onClick={() => setTick((t) => t + 1)}
        >
          <RefreshCw size={15} /> Оновити
        </button>
      </div>

      <div className="product-list-filters">
        <select
          value={store}
          onChange={(e) => change(() => setStore(e.target.value))}
        >
          <option value="">Усі магазини</option>
          {data.stores.map((s) => (
            <option key={s.code} value={s.code}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          value={event}
          onChange={(e) => change(() => setEvent(e.target.value))}
        >
          <option value="">Усі події</option>
          <option value="sale">Продаж / списання</option>
          <option value="restock">Надходження</option>
          <option value="reactivated">Повернувся з обігу</option>
          <option value="new_gtin">Новий штрих-код</option>
          <option value="removed">Видалено зі складу</option>
        </select>
      </div>

      {error && <p className="error-message">{error}</p>}

      <div className="table-scroll">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Час</th>
              <th>Магазин</th>
              <th>Товар / GTIN</th>
              <th>Було → Стало</th>
              <th>Зміна</th>
              <th>Подія</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((r) => {
              const badge = EVENT_LABELS[r.event_type] || {
                label: r.event_type,
                cls: "",
              };
              const unit =
                !Number.isInteger(Number(Number(r.new_qty).toFixed(3))) ||
                (r.old_qty !== null &&
                  !Number.isInteger(Number(Number(r.old_qty).toFixed(3)))) ||
                !Number.isInteger(Number(Number(r.delta).toFixed(3)))
                  ? "кг"
                  : "шт.";
              return (
                <tr key={r.id}>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {new Date(r.created_at).toLocaleString("uk-UA", {
                      day: "2-digit",
                      month: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                  <td>{r.store_name || r.store_code}</td>
                  <td>
                    {r.product_id ? (
                      <button
                        type="button"
                        className="order-id-btn"
                        style={{ textAlign: "left" }}
                        onClick={() => onOpenProduct(r.product_id!)}
                      >
                        {r.product_name || r.product_id}
                      </button>
                    ) : (
                      <span>{r.product_name || "Товар не знайдено в каталозі"}</span>
                    )}
                    <small style={{ display: "block", color: "#929c89" }}>
                      GTIN: {r.gtin}
                    </small>
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {r.old_qty === null ? "—" : fmtQty(r.old_qty, unit)} →{" "}
                    <strong>{fmtQty(r.new_qty, unit)}</strong>
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <strong
                      style={{
                        color:
                          r.delta < 0
                            ? "#a83232"
                            : r.delta > 0
                              ? "#226b32"
                              : "#6d7863",
                      }}
                    >
                      {fmtDelta(r.delta, unit)}
                    </strong>
                  </td>
                  <td>
                    <span className={"order-badge " + badge.cls}>
                      {badge.label}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {!data.items.length && (
        <div className="editor-empty">
          {loading
            ? "Завантаження журналу синхронізації…"
            : "Поки що змін залишків не зафіксовано."}
        </div>
      )}

      <AdminPagination
        total={data.total}
        page={page}
        pageSize={pageSize}
        pageSizes={[25, 50, 100]}
        onPageChange={setPage}
        onPageSizeChange={(n) => {
          setPageSize(n);
          setPage(0);
        }}
      />
    </div>
  );
}
