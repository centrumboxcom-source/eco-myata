"use client";
import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { money } from "@/lib/data";

type Row = Record<string, any>;
const statuses = ["Нове", "В обробці", "Відправлено", "Виконано", "Скасовано"];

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

export default function AdminOrderDetailPage({
  initialOrder,
  products,
  demo,
}: {
  initialOrder: Row;
  products: Row[];
  demo: boolean;
}) {
  const router = useRouter();
  const [detail, setDetail] = useState<Row>(initialOrder);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const save = async (payload: Row) => {
    if (demo) {
      setDetail((d) => ({ ...d, ...payload }));
      setMessage("Збережено (демо).");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.message || "Помилка збереження");
      setDetail(d);
      setMessage("Зміни збережено.");
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <div className="order-modal-title-row">
            <button
              type="button"
              className="button outline"
              onClick={() => {
                if (window.history.length > 1) router.back();
                else router.push("/admin/orders");
              }}
            >
              <ArrowLeft size={16} /> Назад
            </button>
            <h1 style={{ margin: 0 }}>Замовлення #{detail.id.slice(0, 8)}</h1>
            <span className="order-badge">{detail.status}</span>
          </div>
          <p>
            {new Date(detail.created_at).toLocaleString("uk-UA", {
              day: "2-digit",
              month: "2-digit",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        </div>
      </div>

      <div className="admin-panel" style={{ display: "grid", gap: 16 }}>
        <div className="order-modal-grid">
          <div className="order-info-card">
            <div className="order-info-head">
              <span className="order-info-label">Клієнт</span>
              <Link
                className="order-id-btn"
                href={
                  "/admin/customers?q=" +
                  encodeURIComponent(detail.email || detail.phone || "")
                }
              >
                Картка клієнта →
              </Link>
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
            <p>Оплата: {PAYMENT_LABELS[detail.payment] || detail.payment}</p>
            {["cod", "bank"].includes(detail.payment) &&
              detail.payment_status !== "paid" &&
              detail.payment_status !== "refunded" && (
                <button
                  className="button outline"
                  style={{ marginTop: 8, width: "100%" }}
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm("Кошти фактично надійшли?"))
                      void save({ id: detail.id, payment_status: "paid" });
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
                    void save({ id: detail.id, payment_status: "refunded" });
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
            {(detail.items || []).map((i: Row) => {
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
                      <Link
                        href={"/admin/products/" + encodeURIComponent(i.id)}
                        style={{ fontWeight: 600, fontSize: 13.5 }}
                      >
                        {i.name}
                      </Link>
                      <div>
                        <small style={{ color: "#6d7863" }}>
                          {i.quantity} шт. × {money(i.price)}
                          {prod?.gtin ? ` · GTIN ${prod.gtin}` : ""}
                          {prod?.sku ? ` · Арт. ${prod.sku}` : ""}
                        </small>
                      </div>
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
              onChange={(e) => setDetail({ ...detail, status: e.target.value })}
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
              onChange={(e) => setDetail({ ...detail, ttn: e.target.value })}
            />
          </label>
        </div>

        {message && <p className="notice">{message}</p>}
        <div className="modal-actions">
          <button
            className="button"
            disabled={busy}
            onClick={() =>
              save({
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
    </>
  );
}
