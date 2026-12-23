"use client";
import { useState } from "react";
import AdminSettings from "./admin-settings";
import AdminNotifications from "./admin-notifications";
import { defaultSettings } from "@/lib/store-settings";

type Row = Record<string, any>;

const TITLES: Record<string, string> = {
  payments: "Оплата та доставка",
  settings: "Налаштування",
  policies: "Дані продавця та умови",
  integrations: "Google та аналітика",
  notifications: "Сповіщення та листи",
};

export default function AdminSettingsPage({
  initialSettings,
  view,
  demo,
}: {
  initialSettings: Row;
  view: "payments" | "settings" | "policies" | "integrations" | "notifications";
  demo: boolean;
}) {
  const [settings, setSettings] = useState<Row>({
    ...defaultSettings,
    ...initialSettings,
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const save = async () => {
    if (demo) {
      setMessage("Збережено у демо-режимі.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: "store", value: settings }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.message || "Помилка збереження");
      setSettings({ ...defaultSettings, ...(d.value || settings) });
      setMessage("Налаштування збережено.");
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
          <h1>{TITLES[view] || "Налаштування"}</h1>
          <p>Керуйте магазином легко та з турботою.</p>
        </div>
      </div>
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      {view === "notifications" ? (
        <AdminNotifications
          value={settings as any}
          onChange={(v) => setSettings(v)}
          onSave={save}
          busy={busy}
          demo={demo}
        />
      ) : (
        <AdminSettings
          value={settings as any}
          onChange={(v) => setSettings(v)}
          onSave={save}
          busy={busy}
          view={view}
        />
      )}
    </>
  );
}
