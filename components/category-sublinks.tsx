"use client";
import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp } from "lucide-react";

export default function CategorySublinks({
  items,
}: {
  items: { id: string; name: string }[];
}) {
  const [expanded, setExpanded] = useState(false);
  const limit = 4;
  const hasMore = items.length > limit;

  return (
    <div className={"store-variants" + (expanded ? " expanded" : "")}>
      {items.map((x, idx) => (
        <Link
          href={"/category/" + x.id}
          key={x.id}
          className={!expanded && idx >= limit ? "sublink-extra" : ""}
        >
          {x.name}
        </Link>
      ))}
      {hasMore && (
        <button
          type="button"
          className="sublinks-toggle mobile-only"
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? (
            <>
              Згорнути <ChevronUp size={14} />
            </>
          ) : (
            <>
              Ще +{items.length - limit} <ChevronDown size={14} />
            </>
          )}
        </button>
      )}
    </div>
  );
}
