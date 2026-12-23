"use client";
import { useState } from "react";
import Homepage from "./admin-homepage";

type Row = Record<string, any>;

export default function AdminHomepagePage({
  initialSettings,
  products,
  demo,
}: {
  initialSettings: Row;
  products: Row[];
  demo: boolean;
}) {
  const [settings, setSettings] = useState<Row>(initialSettings);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const save = async (value: Row): Promise<boolean> => {
    if (demo) {
      setSettings(value);
      setMessage("Збережено у демо-режимі.");
      return true;
    }
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: "store", value }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.message || "Помилка збереження");
      setSettings(d.value || value);
      setMessage("Головну сторінку оновлено.");
      return true;
    } catch (e) {
      setMessage((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <h1>Головна сторінка</h1>
          <p>Керуйте банером, блоками та добіркою товарів на головній.</p>
        </div>
      </div>
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      <Homepage
        settings={settings}
        products={products}
        demo={demo}
        busy={busy}
        onSave={save}
      />
    </>
  );
}
