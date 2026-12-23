"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Plus, Trash2 } from "lucide-react";
import { Task, Workspace } from "@/lib/types";

interface WorkspaceSwitcherProps {
  workspaces: Workspace[];
  activeWorkspaceId: string;
  tasks: Task[];
  onSwitch: (workspaceId: string) => void;
  onCreate: (name: string) => void;
  onDelete: (workspaceId: string) => void;
  fullWidth?: boolean;
}

export function WorkspaceSwitcher({
  workspaces,
  activeWorkspaceId,
  tasks,
  onSwitch,
  onCreate,
  onDelete,
  fullWidth = false,
}: WorkspaceSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  const active =
    workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setCreating(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setCreating(false);
      }
    };
    window.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const handleAdd = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreate(trimmed);
    setNewName("");
    setCreating(false);
    setOpen(false);
  };

  if (!active) return null;

  return (
    <div ref={ref} className={`relative ${fullWidth ? "w-full" : ""}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-2 rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2 text-[13px] font-medium tracking-tight text-ink hover:border-border-strong cursor-pointer transition-colors ${
          fullWidth ? "w-full justify-between" : ""
        }`}
        title="Switch workspace"
      >
        <span className="flex items-center gap-2 min-w-0">
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: active.color }}
          />
          <span className="truncate max-w-[160px]">{active.name}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-ink-muted/80 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          className={`absolute top-full mt-2 z-50 w-[236px] rounded-2xl border border-border-subtle bg-surface-elevated p-1.5 shadow-[var(--shadow-elevated)] animate-pop ${
            fullWidth ? "left-0 right-0 w-full" : "left-1/2 -translate-x-1/2"
          }`}
        >
          <p className="px-2.5 pt-1.5 pb-1 font-mono text-[9.5px] font-semibold uppercase tracking-widest text-ink-muted">
            Workspaces
          </p>

          <div className="space-y-0.5">
            {workspaces.map((ws) => {
              const isSelected = ws.id === active.id;
              const openCount = tasks.filter(
                (t) => (t.workspaceId || "personal") === ws.id && !t.done
              ).length;

              return (
                <div
                  key={ws.id}
                  className={`group flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition-colors ${
                    isSelected
                      ? "bg-surface-muted text-ink"
                      : "text-ink-secondary hover:bg-surface-muted/60 hover:text-ink"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSwitch(ws.id);
                      setOpen(false);
                    }}
                    className="flex flex-1 min-w-0 items-center gap-2 text-left cursor-pointer"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: ws.color }}
                    />
                    <span className="truncate text-xs font-medium">
                      {ws.name}
                    </span>
                    <span className="ml-auto font-mono text-[10px] text-ink-muted">
                      {openCount}
                    </span>
                  </button>

                  {isSelected ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-today" />
                  ) : (
                    workspaces.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete(ws.id);
                        }}
                        title={`Delete ${ws.name}`}
                        className="opacity-0 group-hover:opacity-100 text-ink-muted hover:text-red-500 cursor-pointer transition-opacity"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-1.5 border-t border-border-subtle pt-1.5">
            {creating ? (
              <div className="flex items-center gap-1.5 px-1.5 py-1">
                <input
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleAdd();
                    if (e.key === "Escape") {
                      setCreating(false);
                      setNewName("");
                    }
                  }}
                  placeholder="Workspace name…"
                  className="min-w-0 flex-1 rounded-lg border border-border-subtle bg-surface px-2 py-1 text-xs text-ink placeholder:text-ink-muted focus:border-today focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAdd}
                  className="rounded-lg bg-ink px-2.5 py-1 text-xs font-semibold text-canvas cursor-pointer"
                >
                  Add
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-today hover:bg-accent-soft cursor-pointer transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New workspace</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
