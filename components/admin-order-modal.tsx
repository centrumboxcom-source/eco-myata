"use client";
import Image from "next/image";
import { X } from "lucide-react";
import { money } from "@/lib/data";

type Row = Record<string, any>;

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  paid: "Оплачено",
  pending: "Очікує оплату",
  refunded: "Повернено",
};

const DELIVERY_LABELS: Record<string, string> = {
  np: "Нова пошта — відділення",
  locker: "Нова пошта — поштомат",
  ukrposhta: "Укрпошта",
  pickup: "Самовивіз",
};

const PAYMENT_LABELS: Record<string, string> = {
  cod: "При отриманні",
  mono: "Monobank",
  liqpay: "LiqPay",
  bank: "Реквізити IBAN",
};

export default function AdminOrderModal({
  detail,
  products,
  statuses,
  busy,
  message,
  onChange,
  onSave,
  onOpenCustomer,
  onClose,
}: {
  detail: Row;
  products: Row[];
  statuses: string[];
  busy: boolean;
  message: string;
  onChange: (next: Row) => void;
  onSave: (payload: Row) => void | Promise<unknown>;
  onOpenCustomer: (target: string) => void;
  onClose: () => void;
}) {
  return (
    <div
      className="admin-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Деталі замовлення"
      onClick={onClose}
    >
      <div
        className="admin-modal-content order-modal-content"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-heading">
          <div>
            <div className="order-modal-title-row">
              <h2 style={{ margin: 0 }}>
                Замовлення #{detail.id.slice(0, 8)}
              </h2>
              <span className="order-badge">{detail.status}</span>
            </div>
            <small style={{ color: "#6d7863" }}>
              {new Date(detail.created_at).toLocaleString("uk-UA", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </small>
          </div>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Закрити"
          >
            <X />
          </button>
        </div>

        <div className="order-modal-grid">
          <div className="order-info-card">
            <div className="order-info-head">
              <span className="order-info-label">Клієнт</span>
              <button
                type="button"
                className="order-id-btn"
                onClick={() => onOpenCustomer(detail.email || detail.phone || "")}
              >
                Картка клієнта →
              </button>
            </div>
            <p>
              <strong>
                {detail.name} {detail.last_name}
              </strong>
            </p>
            <p>
              <a href={"tel:" + detail.phone}>{detail.phone}</a>
            </p>
            {detail.email && (
              <p>
                <a href={"mailto:" + detail.email}>{detail.email}</a>
              </p>
            )}
          </div>

          <div className="order-info-card">
            <div className="order-info-head">
              <span className="order-info-label">Доставка та оплата</span>
              <span
                className={
                  "order-badge " +
                  (detail.payment_status === "paid"
                    ? "is-paid"
                    : detail.payment_status === "refunded"
                      ? "is-refunded"
                      : "is-pending")
                }
              >
                {PAYMENT_STATUS_LABELS[detail.payment_status] ||
                  detail.payment_status}
              </span>
            </div>
            <p>
              <strong>
                {DELIVERY_LABELS[detail.delivery] ||
                  detail.delivery ||
                  "Доставка"}
              </strong>
            </p>
            <p>{[detail.city, detail.address].filter(Boolean).join(", ")}</p>
            <p>
              Оплата: {PAYMENT_LABELS[detail.payment] || detail.payment}
            </p>
            {["cod", "bank"].includes(detail.payment) &&
              detail.payment_status !== "paid" &&
              detail.payment_status !== "refunded" && (
                <button
                  className="button outline"
                  style={{ marginTop: 8, width: "100%" }}
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm("Кошти фактично надійшли?"))
                      void onSave({
                        id: detail.id,
                        payment_status: "paid",
                      });
                  }}
                >
                  Підтвердити надходження коштів
                </button>
              )}
            {detail.payment_status === "paid" && (
              <button
                className="text-button"
                style={{ marginTop: 6 }}
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      "Повернення вже виконане у банку? Ця кнопка лише фіксує факт, кошти не переказує.",
                    )
                  )
                    void onSave({
                      id: detail.id,
                      payment_status: "refunded",
                    });
                }}
              >
                Зафіксувати виконане повернення
              </button>
            )}
          </div>
        </div>

        {detail.payment_review && (
          <p className="error-message">
            Платіж після скасування. Потрібна звірка з банком і повернення
            коштів або нове замовлення.
          </p>
        )}
        {detail.custom_fields &&
          Object.entries(detail.custom_fields).map(([key, entry]) => (
            <p key={key} style={{ fontSize: 13 }}>
              <strong>{(entry as any).label || key}: </strong>
              {String((entry as any).value ?? entry)}
            </p>
          ))}
        {detail.comment && <p className="notice">{detail.comment}</p>}

        <div className="order-items-block">
          <span className="order-info-label">
            Товари та наявність на складах
          </span>
          <div className="order-items-list">
            {detail.items.map((i: Row) => {
              const prod = products.find((p) => p.id === i.id);
              const stocks: {
                store_code: string;
                store_name: string;
                quantity: number;
              }[] = Array.isArray(prod?.store_stocks)
                ? prod.store_stocks
                : [];
              return (
                <div className="order-item-card" key={i.id}>
                  <div className="order-item-main">
                    {prod?.image && (
                      <Image
                        src={prod.image}
                        alt=""
                        width={44}
                        height={44}
                        style={{
                          borderRadius: 6,
                          objectFit: "cover",
                          flexShrink: 0,
                        }}
                      />
                    )}
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                        {i.name}
                      </div>
                      <small style={{ color: "#6d7863" }}>
                        {i.quantity} шт. × {money(i.price)}
                        {prod?.gtin ? ` · GTIN ${prod.gtin}` : ""}
                        {prod?.sku ? ` · Арт. ${prod.sku}` : ""}
                      </small>
                      <div className="order-store-badges">
                        {stocks.length > 0 ? (
                          stocks.map((s) => (
                            <span
                              key={s.store_code}
                              className={
                                "store-stock-pill " +
                                (s.quantity > 0 ? "in-stock" : "out-stock")
                              }
                            >
                              {s.store_name}: {s.quantity} шт.
                            </span>
                          ))
                        ) : (
                          <span
                            className={
                              "store-stock-pill " +
                              ((prod?.stock || 0) > 0
                                ? "in-stock"
                                : "out-stock")
                            }
                          >
                            Склад: {prod?.stock ?? "—"} шт.
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <strong style={{ whiteSpace: "nowrap" }}>
                    {money(i.price * i.quantity)}
                  </strong>
                </div>
              );
            })}
          </div>
        </div>

        <div className="order-total-bar">
          <span>Разом до сплати</span>
          <strong>{money(detail.total)}</strong>
        </div>

        <div className="order-modal-grid">
          <label className="field">
            Статус замовлення
            <select
              value={detail.status}
              onChange={(e) => onChange({ ...detail, status: e.target.value })}
            >
              {statuses.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Номер ТТН
            <input
              type="text"
              value={detail.ttn || ""}
              onChange={(e) => onChange({ ...detail, ttn: e.target.value })}
            />
          </label>
        </div>

        {message && <p className="notice">{message}</p>}
        <div className="modal-actions">
          <button className="button outline" type="button" onClick={onClose}>
            Закрити
          </button>
          <button
            className="button"
            disabled={busy}
            onClick={() =>
              onSave({
                id: detail.id,
                status: detail.status,
                ttn: detail.ttn,
              })
            }
          >
            Зберегти зміни
          </button>
        </div>
      </div>
    </div>
  );
}
