"use client";
import Image from "next/image";
import { Pencil, Trash2 } from "lucide-react";
import { money } from "@/lib/data";

type Row = Record<string, any>;

export default function AdminTable({
  view,
  rows,
  categories,
  statuses,
  search,
  status,
  archive,
  busy,
  demo,
  hasMore,
  ordersCount,
  onSearch,
  onStatus,
  onArchive,
  onDetail,
  onEdit,
  onRemove,
  onSaveOrder,
  onLoadMoreOrders,
}: {
  view: string;
  rows: Row[];
  categories: Row[];
  statuses: string[];
  search: string;
  status: string;
  archive: boolean;
  busy: boolean;
  demo: boolean;
  hasMore: boolean;
  ordersCount: number;
  onSearch: (v: string) => void;
  onStatus: (v: string) => void;
  onArchive: (v: boolean) => void;
  onDetail: (r: Row) => void;
  onEdit: (r: Row) => void;
  onRemove: (r: Row) => void;
  onSaveOrder: (payload: Row) => void;
  onLoadMoreOrders: () => void;
}) {
  const headers =
    view === "products"
      ? ["Товар", "Категорія", "Ціна", "Залишок", "Дії"]
      : view === "orders"
        ? ["Номер", "Покупець", "Дата", "Сума", "Статус", "Дії"]
        : view === "categories"
          ? ["Назва", "Батьківська категорія", "Порядок", "Дії"]
          : view === "promocodes"
            ? ["Промокод", "Знижка", "Використано", "Активний", "Дії"]
            : ["Назва статті", "Статус", "Посилання", "Дії"];

  return (
    <div className="admin-panel">
      <div className="admin-controls">
        {view === "products" && (
          <label className="radio-option">
            <input
              type="checkbox"
              checked={archive}
              onChange={(e) => onArchive(e.target.checked)}
            />
            Архів
          </label>
        )}
        <input
          aria-label="Пошук у таблиці"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder="Пошук за назвою, номером…"
        />
        {view === "orders" && (
          <select value={status} onChange={(e) => onStatus(e.target.value)}>
            <option value="">Усі статуси</option>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
      </div>
      <table className="admin-table">
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.id}
              className={view === "orders" ? "order-row-clickable" : undefined}
              onClick={view === "orders" ? () => onDetail(r) : undefined}
            >
              {view === "products" ? (
                <>
                  <td>
                    <Image src={r.image} alt="" width={40} height={44} />
                    {r.name}
                  </td>
                  <td>
                    {categories.find((c) => c.id === r.category)?.name}
                  </td>
                  <td>{money(r.price)}</td>
                  <td>{r.stock} шт.</td>
                </>
              ) : view === "orders" ? (
                <>
                  <td>
                    <button
                      type="button"
                      className="order-id-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDetail(r);
                      }}
                    >
                      #{r.id.slice(0, 8)}
                    </button>
                    <small style={{ display: "block", color: "#929c89" }}>
                      {Array.isArray(r.items) ? r.items.length : 0} поз.
                    </small>
                  </td>
                  <td>
                    {r.name} {r.last_name}
                    <small style={{ display: "block", color: "#929c89" }}>
                      {r.phone}
                    </small>
                  </td>
                  <td>{new Date(r.created_at).toLocaleDateString("uk-UA")}</td>
                  <td>
                    <strong>{money(r.total)}</strong>
                  </td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <select
                      value={r.status}
                      disabled={busy}
                      onChange={(e) =>
                        onSaveOrder({
                          id: r.id,
                          status: e.target.value,
                        })
                      }
                    >
                      {statuses.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                </>
              ) : view === "categories" ? (
                <>
                  <td>
                    {r.parent_id ? "↳ " : ""}
                    {r.name}
                  </td>
                  <td>
                    {categories.find((c) => c.id === r.parent_id)?.name || "—"}
                  </td>
                  <td>{r.sort_order || 0}</td>
                </>
              ) : view === "promocodes" ? (
                <>
                  <td>
                    <strong>{r.code}</strong>
                  </td>
                  <td>
                    {r.type === "percent" ? r.value + "%" : money(r.value)}
                  </td>
                  <td>
                    {r.uses || 0}
                    {r.max_uses ? " / " + r.max_uses : ""}
                  </td>
                  <td>{r.active ? "Так" : "Ні"}</td>
                </>
              ) : (
                <>
                  <td>{r.title}</td>
                  <td>
                    <span className="status">
                      {r.published ? "Опубліковано" : "Чернетка"}
                    </span>
                  </td>
                  <td>{r.slug}</td>
                </>
              )}
              <td onClick={(e) => e.stopPropagation()}>
                <button
                  className="icon-button"
                  aria-label={
                    view === "orders" ? "Деталі замовлення" : "Редагувати"
                  }
                  onClick={() => (view === "orders" ? onDetail(r) : onEdit(r))}
                >
                  <Pencil size={15} />
                </button>
                {view !== "orders" && (
                  <button
                    className="icon-button"
                    aria-label="Видалити"
                    onClick={() => onRemove(r)}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {view === "orders" && !demo && hasMore && ordersCount >= 200 && (
        <button
          className="button outline"
          disabled={busy}
          onClick={onLoadMoreOrders}
        >
          Завантажити старіші замовлення
        </button>
      )}
      {!rows.length && (
        <div className="admin-empty">
          За цими параметрами записів не знайдено.
        </div>
      )}
    </div>
  );
}
