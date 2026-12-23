"use client";

import React, { useEffect, useMemo, useState } from "react";
import { X, Search, Trash2, Shuffle, Pin, PinOff } from "lucide-react";
import { Sticker, trazoCatalog, type StickerCategory } from "trazo-stickers";

interface StickerPickerProps {
  open: boolean;
  placedCount: number;
  pinned: boolean;
  onClose: () => void;
  onPick: (stickerId: string) => void;
  onScatterRandom: () => void;
  onTogglePin: () => void;
  onClearAll: () => void;
}

const CATEGORY_LABELS: { id: "all" | StickerCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "winter", label: "Winter" },
  { id: "cats", label: "Cats" },
  { id: "hearts", label: "Hearts" },
  { id: "food", label: "Food" },
  { id: "nature", label: "Nature" },
  { id: "symbols", label: "Symbols" },
  { id: "characters", label: "Characters" },
  { id: "music", label: "Music" },
  { id: "retro-tech", label: "Retro" },
  { id: "school", label: "School" },
  { id: "games", label: "Games" },
  { id: "sports", label: "Sports" },
  { id: "ocean", label: "Ocean" },
  { id: "arrows", label: "Arrows" },
];

export function StickerPicker({
  open,
  placedCount,
  pinned,
  onClose,
  onPick,
  onScatterRandom,
  onTogglePin,
  onClearAll,
}: StickerPickerProps) {
  const [category, setCategory] = useState<"all" | StickerCategory>("winter");
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return trazoCatalog.filter((s) => {
      if (category !== "all" && s.category !== category) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
      />

      {/* Modal matching TaskEditorModal & SettingsModal design language */}
      <div className="relative z-10 flex max-h-[82vh] w-full max-w-[560px] flex-col overflow-hidden rounded-[28px] border border-border-subtle bg-surface-elevated shadow-[var(--shadow-elevated)] animate-pop">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-border-subtle px-6 py-4">
          <div className="flex items-center gap-2.5">
            <h3 className="text-base font-bold tracking-tight text-ink">
              Stickers
            </h3>
            <span className="rounded-full bg-surface-muted px-2 py-0.5 font-mono text-[10.5px] font-medium text-ink-muted">
              {filtered.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onTogglePin}
              title={
                pinned
                  ? "Unpin stickers to move or resize"
                  : "Pin all stickers to the page"
              }
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium cursor-pointer transition-colors ${
                pinned
                  ? "border-today/40 bg-accent-soft text-today"
                  : "border-border-subtle bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
              }`}
            >
              {pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
              <span>{pinned ? "Pinned" : "Pin"}</span>
            </button>

            <button
              type="button"
              onClick={onScatterRandom}
              title="Scatter random stickers across the page"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-3 text-xs font-medium text-ink-secondary hover:border-today hover:text-today cursor-pointer transition-colors"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>Random</span>
            </button>

            {placedCount > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                title="Clear all stickers"
                className="inline-flex h-8 items-center gap-1 rounded-full border border-border-subtle bg-surface px-2.5 text-xs font-medium text-ink-muted hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-500 cursor-pointer transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="font-mono text-[11px]">{placedCount}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close sticker picker"
              className="ml-0.5 flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="shrink-0 px-6 pt-4 pb-3">
          <div className="flex items-center gap-2.5 rounded-xl border border-border-subtle bg-surface px-3.5 py-2 focus-within:border-today transition-colors">
            <Search className="h-4 w-4 shrink-0 text-ink-muted" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search stickers (cat, coffee, snow…)"
              className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Category Pills */}
        <div className="shrink-0 flex flex-wrap gap-1.5 px-6 pb-4">
          {CATEGORY_LABELS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-[11.5px] font-semibold transition-all cursor-pointer ${
                category === cat.id
                  ? "bg-ink text-canvas"
                  : "border border-border-subtle bg-surface text-ink-muted hover:border-border-strong hover:text-ink"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Sticker Grid */}
        <div className="flex-1 overflow-y-auto px-6 pb-6">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border-subtle py-12 text-center text-xs text-ink-muted">
              No stickers match &ldquo;{query}&rdquo;
            </div>
          ) : (
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2.5">
              {filtered.map((def) => (
                <button
                  key={def.id}
                  type="button"
                  onClick={() => onPick(def.id)}
                  title={def.name}
                  className="flex aspect-square items-center justify-center rounded-2xl border border-border-subtle bg-surface p-2 hover:border-today hover:bg-accent-soft/45 hover:scale-[1.04] active:scale-95 transition-all cursor-pointer"
                >
                  <Sticker def={def} size={46} />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
