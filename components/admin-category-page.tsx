"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CategoryEditor } from "./admin-categories";

type Row = Record<string, any>;

export default function AdminCategoryPage({
  initialCategory,
  categories,
  products,
  origin,
  demo,
  isNew = false,
}: {
  initialCategory: Row;
  categories: Row[];
  products: Row[];
  origin: string;
  demo: boolean;
  isNew?: boolean;
}) {
  const router = useRouter();
  const [category, setCategory] = useState<Row>(initialCategory);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const save = async (c: Row) => {
    if (demo) {
      setMessage("Збережено (демо).");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(c),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.message || "Помилка збереження");
      setCategory({ ...d, _existing: true });
      setMessage("Зміни збережено.");
      if (isNew && d?.id) {
        router.replace("/admin/categories/" + encodeURIComponent(d.id));
      }
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <CategoryEditor
      key={category._existing ? category.id : "new"}
      value={category}
      categories={categories}
      products={products}
      demo={demo}
      busy={busy}
      message={message}
      origin={origin}
      onChange={setCategory}
      onSave={save}
      onClose={() => {
        if (window.history.length > 1) router.back();
        else router.push("/admin/categories");
      }}
      onProduct={(p) =>
        router.push("/admin/products/" + encodeURIComponent(p.id))
      }
    />
  );
}
