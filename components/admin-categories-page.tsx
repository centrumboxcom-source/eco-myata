"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import Categories from "./admin-categories";

type Row = Record<string, any>;

export default function AdminCategoriesPage({
  initialCategories,
  products,
  demo,
}: {
  initialCategories: Row[];
  products: Row[];
  demo: boolean;
}) {
  const router = useRouter();
  const [categories, setCategories] = useState<Row[]>(initialCategories);
  const [remove, setRemove] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const confirmRemove = async () => {
    if (!remove) return;
    if (demo) {
      setCategories((prev) => prev.filter((c) => c.id !== remove.id));
      setRemove(null);
      return;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/admin/categories", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: remove.id }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.message || "Не вдалося видалити");
      setCategories((prev) => prev.filter((c) => c.id !== remove.id));
      setRemove(null);
      setMessage("Категорію видалено.");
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
          <h1>Категорії ({categories.length})</h1>
          <p>Керуйте структурою каталогу та підкатегоріями.</p>
        </div>
        <Link className="button" href="/admin/categories/new">
          <Plus size={16} /> Додати категорію
        </Link>
      </div>
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      <Categories
        categories={categories}
        products={products}
        onEdit={(c) =>
          router.push("/admin/categories/" + encodeURIComponent(c.id))
        }
        onCreate={(parentId) =>
          router.push(
            parentId
              ? "/admin/categories/new?parent=" + encodeURIComponent(parentId)
              : "/admin/categories/new",
          )
        }
        onRemove={setRemove}
      />
      {remove && (
        <div className="admin-modal" role="dialog" aria-modal="true">
          <div className="admin-modal-content">
            <h2>Видалити категорію?</h2>
            <p>Дія стосується «{remove.name}».</p>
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
