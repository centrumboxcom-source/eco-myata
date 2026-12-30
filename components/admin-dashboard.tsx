"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { money } from "@/lib/data";

type StoreSaleItem = {
  gtin: string;
  product_id: string | null;
  name: string;
  qty: number;
  unit_price: number;
  sum: number;
  last_at: string;
};

type StoreSalePoint = {
  label: string;
  revenue: number;
  count: number;
};

type StoreSaleSummary = {
  store_code: string;
  store_name: string;
  events_count: number;
  estimated_revenue: number;
  series?: StoreSalePoint[];
  items: StoreSaleItem[];
};

type Stats = {
  revenue: number;
  orders: number;
  average: number;
  stock_count: number;
  days: { day: string; revenue: number; orders: number }[];
  store_sales?: StoreSaleSummary[];
};

const fmtQty = (v: number) => {
  const n = Number(Number(v).toFixed(3));
  return `${n} ${Number.isInteger(n) ? "шт." : "кг"}`;
};

export default function AdminDashboard({
  demo,
  period,
  onPeriodChange,
}: {
  demo: boolean;
  period: string;
  onPeriodChange?: (p: string) => void;
}) {
  const [stats, setStats] = useState<Stats | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    if (demo) {
      setStats({
        revenue: 0,
        orders: 0,
        average: 0,
        stock_count: 8,
        days: [],
        store_sales: [],
      });
      return;
    }
    const abort = new AbortController();
    setError("");
    setStats(null);
    fetch("/api/admin/dashboard?days=" + period, { signal: abort.signal })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.message);
        setStats(d);
      })
      .catch((e) => {
        if (!abort.signal.aborted) setError(e.message);
      });
    return () => abort.abort();
  }, [demo, period]);
  if (error) return <p className="error-message">{error}</p>;
  if (!stats) return <p className="admin-panel">Рахуємо показники…</p>;
  const max = Math.max(1, ...stats.days.map((d) => d.revenue));
  const storeSales = stats.store_sales || [];

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <div className="admin-stats">
        {[
          ["Онлайн-дохід", money(stats.revenue)],
          ["Онлайн-замовлення", stats.orders],
          ["Середній чек", money(stats.average)],
          ["Товари в наявності", stats.stock_count],
        ].map(([label, value]) => (
          <div className="stat-card" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>
              {demo
                ? "Демонстраційний перегляд"
                : label === "Товари в наявності"
                  ? "Поточний залишок"
                  : "За обраний період · Київ"}
            </small>
          </div>
        ))}
      </div>

      {storeSales.length > 0 && (
        <div className="store-sales-wrap">
          <div className="store-sales-bar">
            <h2>Продажі по фізичних магазинах</h2>
            {onPeriodChange && (
              <div className="store-period-pills" role="group" aria-label="Період продажів">
                {[
                  ["1", "Сьогодні"],
                  ["7", "7 днів"],
                  ["30", "30 днів"],
                ].map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    className={period === val ? "active" : ""}
                    onClick={() => onPeriodChange(val)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}
          </div>
          {storeSales.length >= 2 &&
            Array.isArray(storeSales[0]?.series) &&
            storeSales[0].series.length > 0 &&
            (() => {
              const totalRev = storeSales.reduce(
                (acc, s) => acc + s.estimated_revenue,
                0,
              );
              const totalCount = storeSales.reduce(
                (acc, s) => acc + s.events_count,
                0,
              );
              const labels = storeSales[0].series!.map((pt) => pt.label);
              const combined = labels.map((lbl, idx) => {
                const perStore = storeSales.map((s) => {
                  const pt = s.series?.[idx];
                  return {
                    name: s.store_name,
                    revenue: pt?.revenue || 0,
                    count: pt?.count || 0,
                  };
                });
                const sumRev = perStore.reduce((a, b) => a + b.revenue, 0);
                const sumCnt = perStore.reduce((a, b) => a + b.count, 0);
                return { label: lbl, sumRev, sumCnt, perStore };
              });
              const maxCombined = Math.max(1, ...combined.map((c) => c.sumRev));
              const colors = ["#2f6f44", "#8db47b", "#c07337"];
              return (
                <section className="admin-panel combined-store-panel">
                  <div className="admin-panel-heading">
                    <div>
                      <h3 style={{ margin: 0, fontSize: 15 }}>
                        Загальні офлайн-продажі (обидва магазини)
                      </h3>
                      <small style={{ color: "#8591a4" }}>
                        Разом: <strong>{money(totalRev)}</strong> · {totalCount} поз.
                      </small>
                    </div>
                    <div className="store-legend">
                      {storeSales.map((s, i) => (
                        <span key={s.store_code} className="store-legend-item">
                          <i
                            style={{
                              background: colors[i % colors.length],
                            }}
                          />
                          {s.store_name} ({money(s.estimated_revenue)})
                        </span>
                      ))}
                    </div>
                  </div>
                  <div
                    className="chart combined-chart"
                    role="img"
                    aria-label={`Загальні офлайн-продажі ${money(totalRev)}`}
                  >
                    {combined.map((pt, idx) => (
                      <div
                        className="chart-column"
                        key={pt.label}
                        title={
                          `${period === "1" ? pt.label + ":00" : pt.label}: ${money(pt.sumRev)} (${pt.sumCnt} поз.)\n` +
                          pt.perStore
                            .map((x) => `${x.name}: ${money(x.revenue)}`)
                            .join(" · ")
                        }
                      >
                        <div
                          className="stacked-bar"
                          style={{
                            height:
                              pt.sumRev > 0
                                ? Math.max(6, (pt.sumRev / maxCombined) * 100) +
                                  "%"
                                : "2px",
                          }}
                        >
                          {pt.sumRev > 0 &&
                            pt.perStore.map((x, i) =>
                              x.revenue > 0 ? (
                                <span
                                  key={x.name}
                                  className="stacked-segment"
                                  style={{
                                    height: (x.revenue / pt.sumRev) * 100 + "%",
                                    background: colors[i % colors.length],
                                  }}
                                />
                              ) : null,
                            )}
                        </div>
                        {(combined.length <= 16 ||
                          idx % 5 === 0 ||
                          idx === combined.length - 1) && (
                          <span className="chart-x-label">{pt.label}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              );
            })()}
          <div className="store-sales-grid">
            {storeSales.map((s) => (
              <section className="admin-panel store-sales-card" key={s.store_code}>
                <div className="store-sales-head">
                  <div>
                    <h3 style={{ margin: 0, fontSize: 16 }}>{s.store_name}</h3>
                    <small style={{ color: "#8591a4" }}>
                      {period === "1"
                        ? "Продажі з Торгсофту за сьогодні"
                        : `Продажі з Торгсофту за ${period} дн.`}
                    </small>
                  </div>
                <Link
                  className="order-id-btn"
                  href={
                    "/admin/sync-log?store=" +
                    encodeURIComponent(s.store_code) +
                    "&event=sale"
                  }
                >
                  Усі продажі →
                </Link>
              </div>

              <div className="store-sales-kpis">
                <div>
                  <span>Виручка (оцінка)</span>
                  <strong>{money(s.estimated_revenue)}</strong>
                </div>
                <div>
                  <span>Позицій продано</span>
                  <strong>{s.events_count}</strong>
                </div>
              </div>

              {Array.isArray(s.series) && s.series.length > 0 && (() => {
                const storeMax = Math.max(1, ...s.series.map((pt) => pt.revenue));
                return (
                  <div className="store-chart-box">
                    <div className="store-chart-label">
                      {period === "1" ? "По годинах (Київ)" : `По днях (${period} дн.)`}
                    </div>
                    <div
                      className="chart store-chart"
                      role="img"
                      aria-label={`${s.store_name}: ${money(s.estimated_revenue)}`}
                    >
                      {s.series.map((pt, idx) => (
                        <div
                          className="chart-column"
                          key={pt.label}
                          title={`${period === "1" ? pt.label + ":00" : pt.label}: ${money(pt.revenue)} (${pt.count} поз.)`}
                        >
                          <div
                            style={{
                              height:
                                pt.revenue > 0
                                  ? Math.max(6, (pt.revenue / storeMax) * 100) + "%"
                                  : "2px",
                            }}
                          />
                          {(s.series!.length <= 16 || idx % 5 === 0 || idx === s.series!.length - 1) && (
                            <span>{pt.label}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {s.items.length > 0 ? (
                <div className="table-scroll">
                  <table className="admin-table store-sales-table">
                    <thead>
                      <tr>
                        <th>Товар</th>
                        <th>К-сть</th>
                        <th>Ціна</th>
                        <th>Сума</th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.items.map((item) => (
                        <tr key={item.gtin + ":" + (item.product_id || "")}>
                          <td>
                            {item.product_id ? (
                              <Link
                                href={
                                  "/admin/products/" +
                                  encodeURIComponent(item.product_id)
                                }
                                className="order-id-btn"
                                style={{ textAlign: "left" }}
                              >
                                {item.name}
                              </Link>
                            ) : (
                              <span>{item.name}</span>
                            )}
                          </td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            {fmtQty(item.qty)}
                          </td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            {item.unit_price ? money(item.unit_price) : "—"}
                          </td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            <strong>
                              {item.sum ? money(item.sum) : "—"}
                            </strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="admin-empty" style={{ margin: "10px 0 0" }}>
                  За обраний період зафіксованих продажів ще немає.
                </p>
              )}
              <small style={{ color: "#8591a4", fontSize: 11, marginTop: 4 }}>
                * Сума рахується за поточною ціною каталогу (без урахування касових знижок).
              </small>
            </section>
          ))}
          </div>
        </div>
      )}

      <section className="admin-panel">
        <div className="admin-panel-heading">
          <h2>Онлайн-продажі за період</h2>
          <span>Оплачені або виконані, без повернених і скасованих</span>
        </div>
        <div
          className="chart"
          role="img"
          aria-label={"Дохід " + money(stats.revenue)}
        >
          {stats.days.map((d, idx) => (
            <div
              className="chart-column"
              key={d.day}
              title={d.day + ": " + money(d.revenue)}
            >
              <div
                style={{ height: Math.max(1, (d.revenue / max) * 100) + "%" }}
              />
              {(stats.days.length <= 14 ||
                idx % 5 === 0 ||
                idx === stats.days.length - 1) && (
                <span>
                  {d.day.slice(8)}.{d.day.slice(5, 7)}
                </span>
              )}
            </div>
          ))}
        </div>
        {!stats.orders && (
          <p className="admin-empty">
            Тут з’являться дані після перших онлайн-замовлень.
          </p>
        )}
      </section>
    </div>
  );
}
