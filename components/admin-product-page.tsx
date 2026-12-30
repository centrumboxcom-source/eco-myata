"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import ProductEditor from "./admin-product-editor";
import { productSchema } from "@/lib/validation";

type Row = Record<string, any>;

export default function AdminProductPage({
  initialProduct,
  categories,
  origin,
  demo,
  isNew = false,
}: {
  initialProduct: Row;
  categories: Row[];
  origin: string;
  demo: boolean;
  isNew?: boolean;
}) {
  const router = useRouter();
  const [product, setProduct] = useState<Row>(initialProduct);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const save = async (p: Row): Promise<boolean> => {
    const parsed = productSchema.safeParse(p);
    if (!parsed.success) {
      setMessage(
        parsed.error.issues[0]?.message || "Перевірте заповнені поля товару.",
      );
      return false;
    }
    if (demo) {
      setMessage("Збережено у демо-режимі.");
      return true;
    }
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.message || "Не вдалося зберегти товар.");
      setProduct(d);
      setMessage("Зміни збережено.");
      try {
        for (let i = 0; i < sessionStorage.length; i++) {
          const k = sessionStorage.key(i);
          if (!k || !k.startsWith("admin_products_cache:")) continue;
          const raw = sessionStorage.getItem(k);
          if (!raw) continue;
          const cached = JSON.parse(raw);
          if (Array.isArray(cached?.items)) {
            let changed = false;
            const nextItems = cached.items.map((item: Row) => {
              if (item.id !== d.id) return item;
              changed = true;
              return { ...item, ...d };
            });
            if (changed) {
              sessionStorage.setItem(
                k,
                JSON.stringify({ ...cached, items: nextItems, ts: Date.now() }),
              );
            }
          }
        }
      } catch {}
      if (isNew && d?.id) {
        router.replace("/admin/products/" + encodeURIComponent(d.id));
      }
      return true;
    } catch (e) {
      setMessage((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const duplicate = async (p: Row) => {
    const copy = {
      ...p,
      id: "prod-" + Date.now(),
      slug: (p.slug || p.id) + "-" + Date.now().toString().slice(-4),
      name: p.name + " (копія)",
      active: false,
      updated_at: undefined,
    };
    setProduct(copy);
    setMessage("Створено копію. Збережіть товар.");
  };

  const makeVariant = (p: Row) => {
    const group = p.variant_group || p.id;
    const copy = {
      ...p,
      id: "prod-" + Date.now(),
      slug: (p.slug || p.id) + "-" + Date.now().toString().slice(-4),
      variant_group: group,
      variant_label: "",
      updated_at: undefined,
    };
    setProduct(copy);
    setMessage("Новий варіант. Вкажіть назву варіанту й збережіть.");
  };

  return (
    <ProductEditor
      key={product.id}
      value={product}
      categories={categories}
      products={[product]}
      demo={demo}
      busy={busy}
      message={message}
      origin={origin}
      onChange={setProduct}
      onSave={save}
      onClose={() => {
        try {
          const raw = sessionStorage.getItem("admin_products_return");
          if (raw) {
            const ret = JSON.parse(raw);
            if (ret?.url) {
              router.push(ret.url);
              return;
            }
          }
        } catch {}
        if (window.history.length > 1) router.back();
        else router.push("/admin/products");
      }}
      onOpen={(p) => router.push("/admin/products/" + encodeURIComponent(p.id))}
      onVariant={makeVariant}
      onDuplicate={duplicate}
    />
  );
}
