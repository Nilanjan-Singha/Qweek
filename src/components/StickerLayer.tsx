"use client";

import React, { useState } from "react";
import { RotateCcw, RotateCw, Minus, Plus, X } from "lucide-react";
import { Sticker, findSticker } from "trazo-stickers";
import { PlacedSticker } from "@/lib/types";

interface StickerLayerProps {
  stickers: PlacedSticker[];
  pinned: boolean;
  onUpdateSticker: (id: string, patch: Partial<PlacedSticker>) => void;
  onDeleteSticker: (id: string) => void;
}

export function StickerLayer({
  stickers,
  pinned,
  onUpdateSticker,
  onDeleteSticker,
}: StickerLayerProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (stickers.length === 0) return null;

  const startDrag = (e: React.PointerEvent, sticker: PlacedSticker) => {
    if (pinned || e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();

    const startX = e.clientX;
    const startY = e.clientY;
    const startXPct = sticker.xPct;
    const startYPx = sticker.yPx;
    const vw = window.innerWidth || 1200;

    setDraggingId(sticker.id);
    setSelectedId(sticker.id);

    const onMove = (moveEvent: PointerEvent) => {
      const dxPct = ((moveEvent.clientX - startX) / vw) * 100;
      const dy = moveEvent.clientY - startY;
      onUpdateSticker(sticker.id, {
        xPct: Math.max(1, Math.min(96, startXPct + dxPct)),
        yPx: Math.max(8, startYPx + dy),
      });
    };

    const onUp = () => {
      setDraggingId(null);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  return (
    <div
      className={`pointer-events-none inset-0 z-25 overflow-hidden print:hidden ${
        pinned ? "absolute" : "fixed"
      }`}
      onClick={() => setSelectedId(null)}
    >
      {stickers.map((item) => {
        const def = findSticker(item.stickerId);
        if (!def) return null;
        const isDragging = draggingId === item.id;
        const isSelected = selectedId === item.id;

        return (
          <div
            key={item.id}
            style={{
              left: `${item.xPct}%`,
              top: `${item.yPx}px`,
            }}
            className={`${
              pinned ? "pointer-events-none" : "pointer-events-auto"
            } group/sticker absolute -translate-x-1/2 -translate-y-1/2 select-none`}
          >
            {/* Hover / Active Controls Pill (hidden when pinned) */}
            {!pinned && (
            <div
              onClick={(e) => e.stopPropagation()}
              className={`absolute -top-9 left-1/2 -translate-x-1/2 flex items-center gap-0.5 rounded-full border border-border-strong bg-surface-elevated/95 px-1.5 py-1 shadow-[var(--shadow-elevated)] backdrop-blur-md transition-opacity ${
                isSelected || isDragging
                  ? "opacity-100"
                  : "opacity-0 group-hover/sticker:opacity-100"
              }`}
            >
              <button
                type="button"
                onClick={() => onUpdateSticker(item.id, { rotate: item.rotate - 15 })}
                title="Rotate left"
                className="flex h-5 w-5 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onUpdateSticker(item.id, { rotate: item.rotate + 15 })}
                title="Rotate right"
                className="flex h-5 w-5 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
              >
                <RotateCw className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateSticker(item.id, { size: Math.max(32, item.size - 12) })
                }
                title="Smaller"
                className="flex h-5 w-5 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
              >
                <Minus className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateSticker(item.id, { size: Math.min(180, item.size + 12) })
                }
                title="Larger"
                className="flex h-5 w-5 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
              >
                <Plus className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteSticker(item.id)}
                title="Remove sticker"
                className="flex h-5 w-5 items-center justify-center rounded-full text-ink-muted hover:bg-red-500/15 hover:text-red-500 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
            )}

            {/* Actual Hand-Drawn Crayon Sticker */}
            <div
              onPointerDown={(e) => startDrag(e, item)}
              title={pinned ? undefined : "Drag to move"}
              className={`transition-transform drop-shadow-sm ${
                pinned
                  ? ""
                  : isDragging
                    ? "cursor-grabbing scale-105"
                    : "cursor-grab hover:scale-[1.03]"
              }`}
            >
              <Sticker def={def} size={item.size} rotate={item.rotate} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
