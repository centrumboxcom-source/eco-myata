"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download } from "lucide-react";
import AdminTable from "./admin-table";
import { csvDownload } from "@/lib/csv";

type Row = Record<string, any>;
const statuses = ["Нове", "В обробці", "Відправлено", "Виконано", "Скасовано"];

export default function AdminOrdersPage({
  initialOrders,
  demo,
}: {
  initialOrders: Row[];
  demo: boolean;
}) {
  const router = useRouter();
  const [orders, setOrders] = useState<Row[]>(initialOrders);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [hasMore, setHasMore] = useState(initialOrders.length >= 200);
  const [message, setMessage] = useState("");

  const rows = orders.filter(
    (o) =>
      (!status || o.status === status) &&
      (
        o.id +
        " " +
        o.name +
        " " +
        o.last_name +
        " " +
        o.phone +
        " " +
        (o.email || "")
      )
        .toLowerCase()
        .includes(search.toLowerCase()),
  );

  const saveOrder = async (payload: Row) => {
    if (demo) {
      setOrders((prev) =>
        prev.map((o) => (o.id === payload.id ? { ...o, ...payload } : o)),
      );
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
      if (!r.ok) throw new Error(d.message || "Помилка оновлення");
      setOrders((prev) => prev.map((o) => (o.id === d.id ? d : o)));
      setMessage("Статус замовлення оновлено.");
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
          <h1>Замовлення ({rows.length})</h1>
          <p>Керуйте замовленнями, ТТН та оплатами.</p>
        </div>
        <button
          type="button"
          className="button outline"
          onClick={() =>
            csvDownload("orders", [
              ["Номер", "Дата", "Покупець", "Телефон", "Місто", "Сума", "Статус", "ТТН"],
              ...orders.map((o) => [
                o.id,
                o.created_at,
                o.name + " " + o.last_name,
                o.phone,
                o.city,
                o.total,
                o.status,
                o.ttn || "",
              ]),
            ])
          }
        >
          <Download size={16} /> CSV завантажених замовлень
        </button>
      </div>
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      <AdminTable
        view="orders"
        rows={rows}
        categories={[]}
        statuses={statuses}
        search={search}
        status={status}
        archive={false}
        busy={busy}
        demo={demo}
        hasMore={hasMore}
        ordersCount={orders.length}
        onSearch={setSearch}
        onStatus={setStatus}
        onArchive={() => {}}
        onDetail={(r) =>
          router.push("/admin/orders/" + encodeURIComponent(r.id))
        }
        onEdit={() => {}}
        onRemove={() => {}}
        onSaveOrder={saveOrder}
        onLoadMoreOrders={async () => {
          setBusy(true);
          try {
            const r = await fetch(
              "/api/admin/orders?page=" + Math.floor(orders.length / 200),
            );
            const d = await r.json();
            if (!r.ok) throw new Error(d.message);
            setHasMore(d.length === 200);
            setOrders((prev) => [
              ...prev,
              ...d.filter((n: Row) => !prev.some((o) => o.id === n.id)),
            ]);
          } catch (e) {
            setMessage((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      />
    </>
  );
}
