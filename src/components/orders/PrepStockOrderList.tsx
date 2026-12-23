"use client";

import { useRef } from "react";
import { staffStockLabel } from "@/data/staffInStockItems";
import type { OrdersLang } from "@/lib/orders/i18n";
import { movePrepStockEntry } from "@/lib/orders/prepStockOrder";
import type { PrepStockCatalogItemRow } from "@/lib/orders/prepStockApi";
import { useDragReorder } from "@/lib/useDragReorder";

type Props = {
  items: PrepStockCatalogItemRow[];
  lang: OrdersLang;
  labels: { drag: string; up: string; down: string };
  onChange: (items: PrepStockCatalogItemRow[]) => void;
  onCommit: (items: PrepStockCatalogItemRow[]) => void;
};

/** Prep Stock order editor: drag the handle or tap the arrows. */
export function PrepStockOrderList({ items, lang, labels, onChange, onCommit }: Props) {
  const current = useRef(items);
  current.current = items;
  const dirty = useRef(false);

  const move = (from: number, to: number) => {
    const next = movePrepStockEntry(current.current, from, to);
    if (next === current.current) return false;
    current.current = next;
    onChange(next);
    return true;
  };

  const drag = useDragReorder(
    (from, to) => {
      if (move(from, to)) dirty.current = true;
    },
    {
      onEnd: () => {
        if (dirty.current) onCommit(current.current);
        dirty.current = false;
      },
    },
  );

  const step = (from: number, to: number) => {
    if (move(from, to)) onCommit(current.current);
  };

  return (
    <div className="orders-prepOrderList">
      {items.map((item, index) => {
        const label = staffStockLabel(item, lang);
        const note = String(item.note || "").trim();
        return (
          <div
            key={item.id}
            ref={(element) => {
              drag.rowRefs.current[index] = element;
            }}
            className={`orders-prepOrderRow ${drag.dragIndex === index ? "dragging" : ""}`}
          >
            <button
              type="button"
              className="orders-prepOrderHandle"
              aria-label={`${labels.drag}: ${label}`}
              {...drag.handleProps(index)}
            >
              ⠿
            </button>
            <div className="orders-prepOrderName">
              <b>{label}</b>
              {note ? <span className="orders-prepStockNote">{note}</span> : null}
            </div>
            <button
              type="button"
              className="orders-prepOrderArrow"
              aria-label={`${labels.up}: ${label}`}
              disabled={index === 0}
              onClick={() => step(index, index - 1)}
            >
              ▲
            </button>
            <button
              type="button"
              className="orders-prepOrderArrow"
              aria-label={`${labels.down}: ${label}`}
              disabled={index === items.length - 1}
              onClick={() => step(index, index + 1)}
            >
              ▼
            </button>
          </div>
        );
      })}
    </div>
  );
}
