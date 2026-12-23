"use client";

import React, { useEffect } from "react";
import { X, Keyboard } from "lucide-react";

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

export const SHORTCUT_SECTIONS: {
  title: string;
  items: { label: string; keys: string[] }[];
}[] = [
  {
    title: "Calendar & Global",
    items: [
      { label: "Previous or next week", keys: ["←", "→"] },
      { label: "Jump to Today", keys: ["T"] },
      { label: "Toggle Monthly view", keys: ["M"] },
      { label: "New task / event", keys: ["N"] },
      { label: "Search", keys: ["Ctrl", "F"] },
      { label: "Print planner", keys: ["Ctrl", "P"] },
      { label: "Today Focus drawer", keys: ["A"] },
      { label: "Shortcuts list", keys: ["?"] },
      { label: "Undo task delete", keys: ["Ctrl", "Z"] },
    ],
  },
  {
    title: "Multi-Select",
    items: [
      { label: "Select / deselect a task", keys: ["Shift", "Click"] },
      { label: "Delete selected tasks", keys: ["⌫"] },
      { label: "Clear selection", keys: ["Esc"] },
    ],
  },
  {
    title: "Task Card Modal",
    items: [
      { label: "Previous task", keys: ["←"] },
      { label: "Next task", keys: ["→"] },
      { label: "Toggle complete", keys: ["C"] },
      { label: "Save & close", keys: ["Esc", "Ctrl+↵"] },
      { label: "Delete task", keys: ["⌫"] },
    ],
  },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "?") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center p-4">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
      />
      <div className="relative z-10 w-full max-w-[560px] max-h-[88vh] overflow-y-auto rounded-[24px] sm:rounded-[28px] border border-border-subtle bg-surface-elevated p-5 sm:p-6 shadow-[var(--shadow-elevated)] animate-pop">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-surface-muted text-ink">
              <Keyboard className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight text-ink">
                Keyboard Shortcuts
              </h2>
              <p className="text-[11.5px] text-ink-muted">
                Press <kbd className="font-mono">?</kbd> anytime to open this guide
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          {SHORTCUT_SECTIONS.map((section) => (
            <div key={section.title} className={section.title === "Calendar & Global" ? "sm:row-span-2" : ""}>
              <h3 className="mb-2.5 font-mono text-[10.5px] font-semibold uppercase tracking-widest text-ink-muted">
                {section.title}
              </h3>
              <div className="space-y-1.5">
                {section.items.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-3 rounded-xl px-2.5 py-1.5 hover:bg-surface-muted/50 transition-colors"
                  >
                    <span className="text-[12.5px] text-ink-secondary">
                      {item.label}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {item.keys.map((k) => (
                        <kbd
                          key={k}
                          className="rounded-md border border-border-strong bg-surface px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-ink shadow-[0_1px_0_rgba(0,0,0,0.08)]"
                        >
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
