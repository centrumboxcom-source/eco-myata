"use client";
import { useEffect, useState } from "react";
import { csvDownload } from "@/lib/csv";
import { money } from "@/lib/data";
type Row = Record<string, any>;
export default function Customers({
  demo,
  subscribers,
  initialQuery = "",
  orders = [],
  onOpenOrder,
}: {
  demo: boolean;
  subscribers: boolean;
  initialQuery?: string;
  orders?: Row[];
  onOpenOrder?: (order: Row) => void;
}) {
  const [rows, setRows] = useState<Row[]>([]),
    [q, setQ] = useState(initialQuery),
    [selected, setSelected] = useState<Row | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(!demo);
  useEffect(() => {
    setQ(initialQuery);
  }, [initialQuery]);
  useEffect(() => {
    if (!initialQuery || !rows.length) return;
    const ql = initialQuery.toLowerCase();
    const match = rows.find(
      (r) =>
        (r.email || "").toLowerCase() === ql ||
        (r.phone || "").toLowerCase() === ql,
    );
    if (match) setSelected(match);
  }, [initialQuery, rows]);
  useEffect(() => {
    if (demo) return;
    fetch("/api/admin/customers" + (subscribers ? "?subscribers=1" : ""))
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw Error(d.message);
        setRows(d);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [demo, subscribers]);
  const filtered = rows.filter((r) =>
    (r.email + " " + r.name + " " + r.phone)
      .toLowerCase()
      .includes(q.toLowerCase()),
  );
  return (
    <div className="admin-panel">
      <div className="editor-section-heading">
        <input
          placeholder="Пошук за email, іменем, телефоном"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button
          className="button outline"
          onClick={() =>
            csvDownload(
              subscribers ? "subscribers" : "customers",
              subscribers
                ? [
                    ["Email", "Дата"],
                    ...filtered.map((r) => [r.email, r.created_at]),
                  ]
                : [
                    [
                      "Покупець",
                      "Email",
                      "Телефон",
                      "Замовлень",
                      "Сума замовлень",
                      "Останнє замовлення",
                    ],
                    ...filtered.map((r) => [
                      r.name,
                      r.email,
                      r.phone,
                      r.orders,
                      r.total,
                      r.last,
                    ]),
                  ],
            )
          }
        >
          Експорт CSV
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {loading ? (
        <p>Завантажуємо…</p>
      ) : (
        <div className="table-scroll">
          <table className="admin-table">
            <thead>
              <tr>
                {(subscribers
                  ? ["Email", "Підписався"]
                  : [
                      "Покупець",
                      "Контакти",
                      "Замовлень",
                      "Сума",
                      "Остання покупка",
                    ]
                ).map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr
                  key={r.email}
                  className={!subscribers ? "order-row-clickable" : undefined}
                  onClick={() => !subscribers && setSelected(r)}
                >
                  {subscribers ? (
                    <>
                      <td>{r.email}</td>
                      <td>
                        {new Date(r.created_at).toLocaleDateString("uk-UA")}
                      </td>
                    </>
                  ) : (
                    <>
                      <td>
                        <button
                          type="button"
                          className="order-id-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelected(r);
                          }}
                        >
                          {r.name}
                        </button>
                      </td>
                      <td>
                        <a
                          href={"mailto:" + r.email}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {r.email}
                        </a>
                        <small>{r.phone}</small>
                      </td>
                      <td>{r.orders}</td>
                      <td>{money(r.total)}</td>
                      <td>{new Date(r.last).toLocaleDateString("uk-UA")}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && (
            <div className="editor-empty">
              {subscribers
                ? "Підписників поки немає."
                : "Клієнти з’являться після перших замовлень."}
            </div>
          )}
        </div>
      )}
      {selected && !subscribers && (
        <div
          className="admin-modal"
          role="dialog"
          aria-modal="true"
          aria-label="Картка клієнта"
          onClick={() => setSelected(null)}
        >
          <div
            className="admin-modal-content order-modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="drawer-heading">
              <div>
                <h2 style={{ margin: 0 }}>{selected.name}</h2>
                <small style={{ color: "#6d7863" }}>Картка клієнта</small>
              </div>
              <button
                className="icon-button"
                onClick={() => setSelected(null)}
                aria-label="Закрити"
              >
                ✕
              </button>
            </div>
            <div className="order-modal-grid">
              <div className="order-info-card">
                <span className="order-info-label">Контакти</span>
                <p>
                  <a href={"tel:" + selected.phone}>{selected.phone}</a>
                </p>
                <p>
                  <a href={"mailto:" + selected.email}>{selected.email}</a>
                </p>
              </div>
              <div className="order-info-card">
                <span className="order-info-label">Статистика</span>
                <p>
                  Замовлень: <strong>{selected.orders}</strong>
                </p>
                <p>
                  На суму: <strong>{money(selected.total)}</strong>
                </p>
                <p>
                  Остання покупка:{" "}
                  {new Date(selected.last).toLocaleDateString("uk-UA")}
                </p>
              </div>
            </div>
            <div className="order-items-block">
              <span className="order-info-label">Історія замовлень</span>
              <div className="order-items-list">
                {orders
                  .filter(
                    (o) =>
                      (o.email &&
                        o.email.toLowerCase() ===
                          (selected.email || "").toLowerCase()) ||
                      (o.phone && o.phone === selected.phone),
                  )
                  .map((o) => (
                    <div
                      key={o.id}
                      className="order-item-card order-row-clickable"
                      onClick={() => {
                        setSelected(null);
                        onOpenOrder?.(o);
                      }}
                    >
                      <div className="order-item-main">
                        <span className="order-id-btn">#{o.id.slice(0, 8)}</span>
                        <span style={{ fontSize: 12, color: "#6d7863" }}>
                          {new Date(o.created_at).toLocaleDateString("uk-UA")} ·{" "}
                          {o.status}
                        </span>
                      </div>
                      <strong>{money(o.total)}</strong>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
