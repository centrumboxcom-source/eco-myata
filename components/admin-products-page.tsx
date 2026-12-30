"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, RefreshCw } from "lucide-react";
import Products from "./admin-products";

type Row = Record<string, any>;

export default function AdminProductsPage({
  categories,
  initialProducts = [],
  demo,
}: {
  categories: Row[];
  initialProducts?: Row[];
  demo: boolean;
}) {
  const router = useRouter();
  const [products, setProducts] = useState<Row[]>(initialProducts);
  const [total, setTotal] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [remove, setRemove] = useState<Row | null>(null);

  const bulk = async (ids: string[], changes: Row) => {
    if (demo) {
      setProducts((prev) =>
        prev.map((p) => (ids.includes(p.id) ? { ...p, ...changes } : p)),
      );
      setMessage(`Оновлено ${ids.length} товарів (демо).`);
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/admin/products/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, changes }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.message || "Помилка оновлення");
      setMessage(`Оновлено ${ids.length} товарів.`);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const duplicate = async (p: Row) => {
    const id = "prod-" + Date.now();
    const copy = {
      ...p,
      id,
      slug: (p.slug || p.id) + "-" + Date.now().toString().slice(-4),
      name: p.name + " (копія)",
      active: false,
      updated_at: undefined,
    };
    if (demo) {
      setProducts((prev) => [copy, ...prev]);
      setMessage("Створено копію товару (демо).");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(copy),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.message || "Не вдалося дублювати");
      router.push("/admin/products/" + encodeURIComponent(d.id));
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const confirmRemove = async () => {
    if (!remove) return;
    if (demo) {
      setProducts((prev) => prev.filter((x) => x.id !== remove.id));
      setRemove(null);
      return;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/admin/products", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: remove.id }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.message || "Не вдалося видалити");
      setMessage(
        d.archived
          ? "Товар перенесено в архів (є в замовленнях)."
          : "Товар видалено.",
      );
      setRemove(null);
      router.refresh();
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
          <h1>{total !== null ? `Товари (${total})` : "Товари"}</h1>
          <p>Керуйте магазином легко та з турботою.</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link className="button outline" href="/admin/sync-log">
            <RefreshCw size={16} /> Журнал синхронізації
          </Link>
          <Link className="button" href="/admin/products/new">
            <Plus size={16} /> Додати товар
          </Link>
        </div>
      </div>
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      <Products
        products={products}
        categories={categories}
        busy={busy}
        serverPaged={!demo}
        onTotalChange={setTotal}
        onEdit={(p) => {
          try {
            sessionStorage.setItem(
              "admin_products_return",
              JSON.stringify({
                url: window.location.pathname + window.location.search,
                scrollY: window.scrollY,
                productId: p.id,
              }),
            );
          } catch {}
          router.push("/admin/products/" + encodeURIComponent(p.id));
        }}
        onDuplicate={duplicate}
        onRemove={setRemove}
        onBulk={bulk}
        onRefresh={() => router.refresh()}
      />
      {remove && (
        <div className="admin-modal" role="dialog" aria-modal="true">
          <div className="admin-modal-content">
            <h2>Видалити товар?</h2>
            <p>
              Дія стосується «{remove.name}». Якщо товар є в замовленнях, він
              перейде в архів.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="button outline"
                onClick={() => setRemove(null)}
              >
                Скасувати
              </button>
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={confirmRemove}
              >
                Підтвердити
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
