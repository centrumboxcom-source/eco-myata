"use client";

export default function AdminPagination({
  total,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizes = [20, 50, 100],
}: {
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizes?: number[];
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(0, page), pages - 1);
  const start = total === 0 ? 0 : current * pageSize + 1;
  const end = Math.min(total, (current + 1) * pageSize);

  const items: (number | "...")[] = [];
  if (pages <= 7) {
    for (let i = 0; i < pages; i++) items.push(i);
  } else {
    items.push(0);
    if (current > 2) items.push("...");
    const from = Math.max(1, current - 1);
    const to = Math.min(pages - 2, current + 1);
    for (let i = from; i <= to; i++) items.push(i);
    if (current < pages - 3) items.push("...");
    items.push(pages - 1);
  }

  return (
    <div className="table-pagination">
      <span>
        {total === 0
          ? "Нічого не знайдено"
          : `Показано ${start}–${end} з ${total}`}
      </span>
      {onPageSizeChange && (
        <label className="pagination-size">
          <span>На сторінці:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              onPageSizeChange(Number(e.target.value));
              onPageChange(0);
            }}
          >
            {pageSizes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="pagination-controls">
        <button
          type="button"
          disabled={current === 0}
          onClick={() => onPageChange(current - 1)}
        >
          Назад
        </button>
        {items.map((item, idx) =>
          item === "..." ? (
            <span key={"dots-" + idx} className="pagination-dots">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              className={item === current ? "active" : ""}
              onClick={() => onPageChange(item)}
            >
              {item + 1}
            </button>
          ),
        )}
        <button
          type="button"
          disabled={current >= pages - 1}
          onClick={() => onPageChange(current + 1)}
        >
          Далі
        </button>
      </div>
    </div>
  );
}
