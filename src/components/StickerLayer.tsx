"use client";

import React, { useRef, useState } from "react";
import { RotateCcw, RotateCw, Minus, Plus, X } from "lucide-react";
import { Sticker, findSticker } from "trazo-stickers";
import { PlacedSticker } from "@/lib/types";

interface StickerLayerProps {
  stickers: PlacedSticker[];
  pinned: boolean;
  onUpdateSticker: (id: string, patch: Partial<PlacedSticker>) => void;
  onDeleteSticker: (id: string) => void;
}

const LONG_PRESS_MS = 420;

export function StickerLayer({
  stickers,
  pinned,
  onUpdateSticker,
  onDeleteSticker,
}: StickerLayerProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (stickers.length === 0) return null;

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const beginDrag = (
    clientX: number,
    clientY: number,
    sticker: PlacedSticker
  ) => {
    const startX = clientX;
    const startY = clientY;
    const startXPct = sticker.xPct;
    const startYPx = sticker.yPx;
    const vw = window.innerWidth || 1200;

    setDraggingId(sticker.id);
    setSelectedId(sticker.id);

    const onMove = (moveEvent: PointerEvent) => {
      const dxPct = ((moveEvent.clientX - startX) / vw) * 100;
      const dy = moveEvent.clientY - startY;
      onUpdateSticker(sticker.id, {
        xPct: Math.max(4, Math.min(96, startXPct + dxPct)),
        yPx: Math.max(16, startYPx + dy),
      });
    };

    const onUp = () => {
      setDraggingId(null);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const handlePointerDown = (e: React.PointerEvent, sticker: PlacedSticker) => {
    if (pinned) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;

    e.stopPropagation();

    // On mouse (desktop): drag immediately as before
    if (e.pointerType === "mouse") {
      e.preventDefault();
      beginDrag(e.clientX, e.clientY, sticker);
      return;
    }

    // On touch (mobile/tablet): if already selected, drag immediately; otherwise require long-press
    if (selectedId === sticker.id) {
      e.preventDefault();
      beginDrag(e.clientX, e.clientY, sticker);
      return;
    }

    const startX = e.clientX;
    const startY = e.clientY;
    cancelLongPress();

    longPressTimerRef.current = setTimeout(() => {
      longPressTimerRef.current = null;
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate(25);
        } catch {
          // Ignore vibrate errors
        }
      }
      beginDrag(startX, startY, sticker);
    }, LONG_PRESS_MS);
  };

  const handlePointerMoveCancel = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" && longPressTimerRef.current) {
      // Cancel long-press if user starts scrolling before hold completes
      cancelLongPress();
    }
  };

  return (
    <div
      className="pointer-events-none absolute inset-0 z-25 overflow-hidden print:hidden"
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
            {/* Hover / Long-Press Controls Pill */}
            {!pinned && (
              <div
                onClick={(e) => e.stopPropagation()}
                className={`absolute -top-10 left-1/2 -translate-x-1/2 z-30 flex items-center gap-0.5 rounded-full border border-border-strong bg-surface-elevated/95 px-1.5 py-1 shadow-[var(--shadow-elevated)] backdrop-blur-md transition-opacity ${
                  isSelected || isDragging
                    ? "opacity-100 pointer-events-auto"
                    : "opacity-0 pointer-events-none sm:group-hover/sticker:opacity-100 sm:group-hover/sticker:pointer-events-auto"
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSticker(item.id, { rotate: item.rotate - 15 })
                  }
                  title="Rotate left"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSticker(item.id, { rotate: item.rotate + 15 })
                  }
                  title="Rotate right"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
                >
                  <RotateCw className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSticker(item.id, { size: Math.max(32, item.size - 12) })
                  }
                  title="Smaller"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSticker(item.id, { size: Math.min(180, item.size + 12) })
                  }
                  title="Larger"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
                >
                  <Plus className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteSticker(item.id)}
                  title="Remove sticker"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-ink-muted hover:bg-red-500/15 hover:text-red-500 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}

            {/* Actual Hand-Drawn Crayon Sticker */}
            <div
              onPointerDown={(e) => handlePointerDown(e, item)}
              onPointerMove={handlePointerMoveCancel}
              onPointerUp={cancelLongPress}
              onPointerCancel={cancelLongPress}
              onContextMenu={(e) => {
                if (!pinned) e.preventDefault();
              }}
              title={pinned ? undefined : "Drag to move (long-press on mobile)"}
              className={`transition-transform drop-shadow-sm ${
                isSelected ? "touch-none ring-1 ring-today/60 rounded-xl" : ""
              } ${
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
