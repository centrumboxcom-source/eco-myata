"use client";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import AdminTable from "./admin-table";
import AdminImage from "./admin-image";

type Row = Record<string, any>;

export default function AdminSimpleResource({
  view,
  initialRows,
  demo,
}: {
  view: "promocodes" | "posts" | "reviews";
  initialRows: Row[];
  demo: boolean;
}) {
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [search, setSearch] = useState("");
  const [editor, setEditor] = useState<Row | null>(null);
  const [remove, setRemove] = useState<Row | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const filtered = rows.filter((r) =>
    JSON.stringify(r).toLowerCase().includes(search.toLowerCase()),
  );

  const create = () => {
    if (view === "promocodes") {
      setEditor({
        id: "promo-" + Date.now(),
        code: "",
        type: "percent",
        value: 10,
        min_order: 0,
        max_uses: null,
        uses: 0,
        active: true,
        expires_at: null,
        _existing: false,
      });
    } else if (view === "posts") {
      setEditor({
        id: "post-" + Date.now(),
        slug: "",
        title: "",
        excerpt: "",
        content: "",
        image: "/images/tea.jpg",
        published: false,
        _existing: false,
      });
    }
  };

  const save = async (payload: Row) => {
    if (demo) {
      setRows((prev) =>
        prev.some((x) => x.id === payload.id)
          ? prev.map((x) => (x.id === payload.id ? payload : x))
          : [payload, ...prev],
      );
      setEditor(null);
      setMessage("Збережено (демо).");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/admin/" + view, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.message || "Помилка збереження");
      setRows((prev) =>
        prev.some((x) => x.id === d.id)
          ? prev.map((x) => (x.id === d.id ? d : x))
          : [d, ...prev],
      );
      setEditor(null);
      setMessage("Зміни збережено.");
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const confirmRemove = async () => {
    if (!remove) return;
    if (demo) {
      setRows((prev) => prev.filter((x) => x.id !== remove.id));
      setRemove(null);
      return;
    }
    setBusy(true);
    try {
      const r = await fetch("/api/admin/" + view, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: remove.id }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.message || "Не вдалося видалити");
      setRows((prev) => prev.filter((x) => x.id !== remove.id));
      setRemove(null);
      setMessage("Запис видалено.");
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const title =
    view === "promocodes"
      ? `Промокоди (${rows.length})`
      : view === "posts"
        ? `Блог / Статті (${rows.length})`
        : `Відгуки (${rows.length})`;

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <h1>{title}</h1>
          <p>Керуйте магазином легко та з турботою.</p>
        </div>
        {view !== "reviews" && (
          <button type="button" className="button" onClick={create}>
            <Plus size={16} />{" "}
            {view === "promocodes" ? "Створити промокод" : "Нова стаття"}
          </button>
        )}
      </div>
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      {view === "reviews" ? (
        <div className="admin-panel" style={{ display: "grid", gap: 12 }}>
          {filtered.map((r) => (
            <div key={r.id} className="order-item-card">
              <div>
                <strong>{r.author}</strong> · {r.rating} ★{" "}
                <small style={{ color: "#6d7863" }}>
                  {r.product_id || "Магазин"}
                </small>
                <p style={{ margin: "6px 0 0", fontSize: 13 }}>{r.comment}</p>
              </div>
              <button
                type="button"
                className="button outline"
                disabled={busy}
                onClick={() => save({ id: r.id, approved: !r.approved })}
              >
                {r.approved ? "Приховати" : "Опублікувати"}
              </button>
            </div>
          ))}
          {!filtered.length && (
            <p className="admin-empty">Нові відгуки з’являться тут.</p>
          )}
        </div>
      ) : (
        <AdminTable
          view={view}
          rows={filtered}
          categories={[]}
          statuses={[]}
          search={search}
          status=""
          archive={false}
          busy={busy}
          demo={demo}
          hasMore={false}
          ordersCount={0}
          onSearch={setSearch}
          onStatus={() => {}}
          onArchive={() => {}}
          onDetail={() => {}}
          onEdit={(r) => setEditor({ ...r, _existing: true })}
          onRemove={setRemove}
          onSaveOrder={() => {}}
          onLoadMoreOrders={() => {}}
        />
      )}

      {editor && (
        <div
          className="admin-modal"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditor(null)}
        >
          <div
            className="admin-modal-content"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="drawer-heading">
              <h2>
                {editor._existing
                  ? "Редагування"
                  : view === "promocodes"
                    ? "Новий промокод"
                    : "Нова стаття"}
              </h2>
              <button
                type="button"
                className="icon-button"
                onClick={() => setEditor(null)}
              >
                <X />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void save(editor);
              }}
              style={{ display: "grid", gap: 12 }}
            >
              {view === "promocodes" ? (
                <>
                  <label className="field">
                    Код промокоду
                    <input
                      required
                      value={editor.code}
                      onChange={(e) =>
                        setEditor({
                          ...editor,
                          code: e.target.value.toUpperCase(),
                        })
                      }
                    />
                  </label>
                  <label className="field">
                    Тип знижки
                    <select
                      value={editor.type}
                      onChange={(e) =>
                        setEditor({ ...editor, type: e.target.value })
                      }
                    >
                      <option value="percent">Відсоток (%)</option>
                      <option value="fixed">Фіксована сума (₴)</option>
                    </select>
                  </label>
                  <label className="field">
                    Значення
                    <input
                      type="number"
                      min={1}
                      required
                      value={editor.value}
                      onChange={(e) =>
                        setEditor({ ...editor, value: Number(e.target.value) })
                      }
                    />
                  </label>
                  <label className="field">
                    Мін. сума замовлення
                    <input
                      type="number"
                      min={0}
                      value={editor.min_order || 0}
                      onChange={(e) =>
                        setEditor({
                          ...editor,
                          min_order: Number(e.target.value),
                        })
                      }
                    />
                  </label>
                  <label className="radio-option">
                    <input
                      type="checkbox"
                      checked={editor.active !== false}
                      onChange={(e) =>
                        setEditor({ ...editor, active: e.target.checked })
                      }
                    />
                    Активний
                  </label>
                </>
              ) : (
                <>
                  <label className="field">
                    Заголовок
                    <input
                      required
                      value={editor.title}
                      onChange={(e) =>
                        setEditor({ ...editor, title: e.target.value })
                      }
                    />
                  </label>
                  <label className="field">
                    URL (slug)
                    <input
                      required
                      value={editor.slug}
                      onChange={(e) =>
                        setEditor({ ...editor, slug: e.target.value })
                      }
                    />
                  </label>
                  <label className="field">
                    Короткий опис
                    <textarea
                      rows={2}
                      value={editor.excerpt || ""}
                      onChange={(e) =>
                        setEditor({ ...editor, excerpt: e.target.value })
                      }
                    />
                  </label>
                  <label className="field">
                    Текст статті
                    <textarea
                      rows={6}
                      value={editor.content || ""}
                      onChange={(e) =>
                        setEditor({ ...editor, content: e.target.value })
                      }
                    />
                  </label>
                  <AdminImage
                    label="Обкладинка"
                    value={editor.image || ""}
                    demo={demo}
                    disabled={busy}
                    onBusy={setBusy}
                    onMessage={setMessage}
                    onChange={(v) => setEditor({ ...editor, image: v })}
                  />
                  <label className="radio-option">
                    <input
                      type="checkbox"
                      checked={!!editor.published}
                      onChange={(e) =>
                        setEditor({ ...editor, published: e.target.checked })
                      }
                    />
                    Опубліковано
                  </label>
                </>
              )}
              <div className="modal-actions">
                <button
                  type="button"
                  className="button outline"
                  onClick={() => setEditor(null)}
                >
                  Скасувати
                </button>
                <button type="submit" className="button" disabled={busy}>
                  Зберегти
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {remove && (
        <div className="admin-modal" role="dialog" aria-modal="true">
          <div className="admin-modal-content">
            <h2>Видалити запис?</h2>
            <p>Дія незворотна.</p>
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
                Видалити
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
