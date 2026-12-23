"use client";

import React, { useEffect } from "react";
import {
  Copy,
  Trash2,
  Pencil,
  Check,
  Inbox,
} from "lucide-react";
import { Task } from "@/lib/types";

export interface ContextMenuState {
  task: Task;
  x: number;
  y: number;
}

interface ContextMenuProps {
  menu: ContextMenuState | null;
  isCalendarMode: boolean;
  onClose: () => void;
  onDuplicate: (task: Task) => void;
  onEdit: (task: Task) => void;
  onToggleDone: (taskId: string) => void;
  onMoveToSomeday: (taskId: string) => void;
  onDelete: (taskId: string) => void;
}

export function ContextMenu({
  menu,
  isCalendarMode,
  onClose,
  onDuplicate,
  onEdit,
  onToggleDone,
  onMoveToSomeday,
  onDelete,
}: ContextMenuProps) {
  useEffect(() => {
    if (!menu) return;
    const handleClick = () => onClose();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("click", handleClick);
    window.addEventListener("scroll", handleClick, true);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("click", handleClick);
      window.removeEventListener("scroll", handleClick, true);
      window.removeEventListener("keydown", handleKey);
    };
  }, [menu, onClose]);

  if (!menu) return null;

  // Keep menu comfortably inside viewport
  const menuW = 192;
  const menuH = 210;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const left = Math.min(menu.x, vw - menuW - 12);
  const top = Math.min(menu.y, vh - menuH - 12);

  return (
    <div
      style={{ left: Math.max(8, left), top: Math.max(8, top), width: menuW }}
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-[70] rounded-2xl border border-border-strong bg-surface-elevated p-1.5 shadow-[var(--shadow-elevated)] animate-pop"
    >
      <button
        type="button"
        onClick={() => {
          onDuplicate(menu.task);
          onClose();
        }}
        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer transition-colors"
      >
        <Copy className="h-3.5 w-3.5 text-today" />
        <span>Duplicate & paste</span>
      </button>

      <button
        type="button"
        onClick={() => {
          onEdit(menu.task);
          onClose();
        }}
        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink cursor-pointer transition-colors"
      >
        <Pencil className="h-3.5 w-3.5" />
        <span>Edit</span>
      </button>

      {/* Only show task actions in Calendar mode when the item is actually a task shared with Calendar */}
      {(!isCalendarMode || menu.task.kind !== "event") && (
        <>
          <button
            type="button"
            onClick={() => {
              onToggleDone(menu.task.id);
              onClose();
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink cursor-pointer transition-colors"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{menu.task.done ? "Mark incomplete" : "Mark complete"}</span>
          </button>

          {menu.task.date !== null && (
            <button
              type="button"
              onClick={() => {
                onMoveToSomeday(menu.task.id);
                onClose();
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink cursor-pointer transition-colors"
            >
              <Inbox className="h-3.5 w-3.5" />
              <span>Move to Someday</span>
            </button>
          )}
        </>
      )}

      <div className="my-1 border-t border-border-subtle" />

      <button
        type="button"
        onClick={() => {
          onDelete(menu.task.id);
          onClose();
        }}
        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-red-500 hover:bg-red-500/10 cursor-pointer transition-colors"
      >
        <Trash2 className="h-3.5 w-3.5" />
        <span>Delete</span>
      </button>
    </div>
  );
}
