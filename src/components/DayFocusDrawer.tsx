"use client";

import React, { useState } from "react";
import { X, Plus, Clock, Check, ChevronLeft, ChevronRight } from "lucide-react";
import { Task } from "@/lib/types";
import {
  addDaysKey,
  formatDuration,
  formatFriendlyDate,
  formatTimeDisplay,
  parseDateKey,
  timeToMinutes,
} from "@/lib/dates";

interface DayFocusDrawerProps {
  dateKey: string | null;
  tasks: Task[];
  onClose: () => void;
  onChangeDate: (newDateKey: string) => void;
  onAddTask: (title: string, dateKey: string, startTime?: string) => void;
  onToggleTask: (id: string) => void;
  onEditTask: (task: Task) => void;
  onScheduleTime: (taskId: string, startTime: string | undefined) => void;
}

const HOURS = Array.from({ length: 17 }, (_, i) => i + 6); // 6 AM to 10 PM

export function DayFocusDrawer({
  dateKey,
  tasks,
  onClose,
  onChangeDate,
  onAddTask,
  onToggleTask,
  onEditTask,
  onScheduleTime,
}: DayFocusDrawerProps) {
  const [draft, setDraft] = useState("");
  const [dragOverHour, setDragOverHour] = useState<number | null>(null);

  if (!dateKey) return null;

  const dateObj = parseDateKey(dateKey);
  const dayTasks = tasks
    .filter((t) => t.date === dateKey)
    .sort((a, b) => Number(a.done) - Number(b.done) || a.order - b.order);

  const unscheduled = dayTasks.filter((t) => !t.startTime);
  const scheduled = dayTasks.filter((t) => Boolean(t.startTime));

  const doneCount = dayTasks.filter((t) => t.done).length;

  const handleQuickAdd = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onAddTask(trimmed, dateKey);
    setDraft("");
  };

  const handleDragStartLocal = (e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData("text/cadence-task-id", taskId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDropOnHour = (e: React.DragEvent, hour: number) => {
    e.preventDefault();
    setDragOverHour(null);
    const taskId = e.dataTransfer.getData("text/cadence-task-id");
    if (!taskId) return;
    onScheduleTime(taskId, `${String(hour).padStart(2, "0")}:00`);
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/25 backdrop-blur-[2px] transition-opacity"
      />

      {/* Drawer */}
      <div className="relative z-10 flex h-full w-full max-w-[460px] flex-col border-l border-border-subtle bg-surface shadow-[var(--shadow-elevated)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChangeDate(addDaysKey(dateKey, -1))}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div>
              <h2 className="text-base font-bold tracking-tight text-ink">
                {formatFriendlyDate(dateKey)}
              </h2>
              <p className="font-mono text-[11px] text-ink-muted">
                {dateObj.toLocaleDateString(undefined, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
                {dayTasks.length > 0 ? ` · ${doneCount}/${dayTasks.length} done` : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onChangeDate(addDaysKey(dateKey, 1))}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Unscheduled tasks section */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
                Anytime ({unscheduled.length})
              </h3>
              <span className="text-[11px] text-ink-muted">
                Drag onto an hour below
              </span>
            </div>

            <div className="space-y-1.5">
              {unscheduled.map((task) => (
                <div
                  key={task.id}
                  draggable
                  onDragStart={(e) => handleDragStartLocal(e, task.id)}
                  onClick={() => onEditTask(task)}
                  className={`flex items-center gap-2.5 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 cursor-pointer hover:border-border-strong transition-all ${
                    task.done ? "opacity-55" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleTask(task.id);
                    }}
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border cursor-pointer ${
                      task.done
                        ? "border-transparent text-white"
                        : "border-border-strong hover:border-accent"
                    }`}
                    style={
                      task.done
                        ? { backgroundColor: task.color || "var(--accent)" }
                        : undefined
                    }
                  >
                    {task.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                  </button>
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: task.color || "var(--border-strong)" }}
                  />
                  <span
                    className={`flex-1 text-[13px] font-medium truncate ${
                      task.done ? "line-through text-ink-muted" : "text-ink"
                    }`}
                  >
                    {task.title}
                  </span>
                </div>
              ))}
            </div>

            {/* Quick add */}
            <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-border-subtle bg-surface-muted/50 px-3 py-2 focus-within:border-border-strong focus-within:bg-surface-elevated">
              <Plus className="h-3.5 w-3.5 text-ink-muted" />
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleQuickAdd();
                }}
                placeholder="Add a task for this day…"
                className="w-full bg-transparent text-[13px] text-ink placeholder:text-ink-muted focus:outline-none"
              />
            </div>
          </section>

          {/* Optional hourly time-blocking */}
          <section>
            <div className="mb-2.5 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-accent" />
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
                Time Blocks (Optional)
              </h3>
            </div>

            <div className="rounded-xl border border-border-subtle bg-surface-elevated/60 overflow-hidden">
              {HOURS.map((hour) => {
                const slotTasks = scheduled.filter((t) => {
                  if (!t.startTime) return false;
                  const h = Math.floor(timeToMinutes(t.startTime) / 60);
                  return h === hour;
                });
                const isOver = dragOverHour === hour;
                const label = formatTimeDisplay(`${String(hour).padStart(2, "0")}:00`);

                return (
                  <div
                    key={hour}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragOverHour !== hour) setDragOverHour(hour);
                    }}
                    onDragLeave={() => setDragOverHour(null)}
                    onDrop={(e) => handleDropOnHour(e, hour)}
                    className={`flex min-h-[48px] border-b border-border-subtle/70 last:border-b-0 transition-colors ${
                      isOver ? "bg-accent-soft/60" : ""
                    }`}
                  >
                    <div className="w-[62px] shrink-0 border-r border-border-subtle/70 px-2.5 py-2 text-right font-mono text-[10.5px] text-ink-muted">
                      {label}
                    </div>
                    <div className="flex-1 p-1.5 space-y-1">
                      {slotTasks.map((task) => (
                        <div
                          key={task.id}
                          draggable
                          onDragStart={(e) => handleDragStartLocal(e, task.id)}
                          onClick={() => onEditTask(task)}
                          className={`group flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5 cursor-pointer hover:border-border-strong ${
                            task.done ? "opacity-55" : ""
                          }`}
                          style={{
                            borderLeftWidth: 3,
                            borderLeftColor: task.color || "var(--accent)",
                          }}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleTask(task.id);
                              }}
                              className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border cursor-pointer ${
                                task.done
                                  ? "border-transparent text-white"
                                  : "border-border-strong"
                              }`}
                              style={
                                task.done
                                  ? { backgroundColor: task.color || "var(--accent)" }
                                  : undefined
                              }
                            >
                              {task.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                            </button>
                            <span
                              className={`text-xs font-medium truncate ${
                                task.done ? "line-through text-ink-muted" : "text-ink"
                              }`}
                            >
                              {task.title}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-mono text-[10px] text-ink-muted">
                              {formatDuration(task.durationMinutes || 60)}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onScheduleTime(task.id, undefined);
                              }}
                              title="Unschedule time"
                              className="opacity-0 group-hover:opacity-100 text-ink-muted hover:text-accent cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
