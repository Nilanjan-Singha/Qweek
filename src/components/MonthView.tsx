"use client";

import React, { useState } from "react";
import { Task } from "@/lib/types";
import {
  formatDateKey,
  getMonthGridDates,
  getTodayKey,
  isSameMonth,
} from "@/lib/dates";

interface MonthViewProps {
  anchorDate: Date;
  weekStartsOn: 0 | 1;
  tasks: Task[];
  showCompleted: boolean;
  onEditTask: (task: Task) => void;
  onOpenFocus: (dateKey: string) => void;
  onDragStart: (e: React.DragEvent, taskId: string) => void;
  onDropOnDay: (e: React.DragEvent, dateKey: string) => void;
}

function getPriorityBg(priority?: Task["priority"]): string | undefined {
  if (priority === "high") return "rgba(239, 68, 68, 0.14)";
  if (priority === "medium") return "rgba(234, 179, 8, 0.13)";
  if (priority === "low") return "rgba(59, 130, 246, 0.13)";
  return undefined;
}

export function MonthView({
  anchorDate,
  weekStartsOn,
  tasks,
  showCompleted,
  onEditTask,
  onOpenFocus,
  onDragStart,
  onDropOnDay,
}: MonthViewProps) {
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const gridDates = getMonthGridDates(anchorDate, weekStartsOn);
  const todayKey = getTodayKey();

  const weekdayLabels =
    weekStartsOn === 1
      ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
      : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  return (
    <div className="w-full flex-1 overflow-x-auto bg-canvas">
      <div className="min-w-[640px]">
      {/* Weekday header */}
      <div className="grid grid-cols-7 border-b border-border-strong">
        {weekdayLabels.map((label) => (
          <div
            key={label}
            className="px-3 py-2.5 text-center font-mono text-[11px] font-medium uppercase tracking-widest text-ink-muted"
          >
            {label}
          </div>
        ))}
      </div>

      {/* 6x7 day cells */}
      <div className="grid grid-cols-7">
        {gridDates.map((date, idx) => {
          const key = formatDateKey(date);
          const inMonth = isSameMonth(date, anchorDate);
          const isToday = key === todayKey;
          const isOver = dragOverKey === key;

          const dayTasks = tasks
            .filter((t) => t.date === key)
            .filter((t) => (showCompleted ? true : !t.done))
            .sort((a, b) => Number(a.done) - Number(b.done) || a.order - b.order);

          return (
            <div
              key={key}
              onClick={() => onOpenFocus(key)}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverKey !== key) setDragOverKey(key);
              }}
              onDragLeave={() => setDragOverKey(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverKey(null);
                onDropOnDay(e, key);
              }}
              className={`min-h-[112px] cursor-pointer border-b border-r border-border-subtle p-2 transition-colors ${
                (idx + 1) % 7 === 0 ? "border-r-0" : ""
              } ${idx >= 35 ? "border-b-0" : ""} ${
                isOver
                  ? "bg-accent-soft/60"
                  : !inMonth
                    ? "bg-surface-muted/25 text-ink-muted/60"
                    : "bg-surface hover:bg-surface-muted/25"
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between">
                <span
                  className={`inline-flex h-6 min-w-[24px] items-center justify-center rounded-full px-1 font-mono text-[11px] font-semibold ${
                    isToday
                      ? "bg-accent text-white"
                      : inMonth
                        ? "text-ink-secondary"
                        : "text-ink-muted/60"
                  }`}
                >
                  {date.getDate()}
                </span>
                {dayTasks.length > 0 && (
                  <span className="font-mono text-[10px] text-ink-muted">
                    {dayTasks.filter((t) => t.done).length}/{dayTasks.length}
                  </span>
                )}
              </div>

              <div className="space-y-1">
                {dayTasks.slice(0, 3).map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      e.stopPropagation();
                      onDragStart(e, task.id);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditTask(task);
                    }}
                    style={
                      !task.done
                        ? {
                            backgroundColor:
                              getPriorityBg(task.priority) || undefined,
                          }
                        : undefined
                    }
                    className={`flex w-full items-center gap-1.5 rounded-md px-1.5 py-0.5 text-left text-[11px] font-medium transition-opacity cursor-pointer ${
                      task.done
                        ? "opacity-50 line-through text-ink-muted bg-surface-muted"
                        : getPriorityBg(task.priority)
                          ? "border border-transparent hover:brightness-110"
                          : "bg-surface-elevated border border-border-subtle text-ink hover:border-border-strong"
                    }`}
                  >
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: task.color || "var(--accent)" }}
                    />
                    <span
                      className="truncate"
                      style={
                        !task.done && task.textColor
                          ? { color: task.textColor }
                          : undefined
                      }
                    >
                      {task.title}
                    </span>
                  </button>
                ))}
                {dayTasks.length > 3 && (
                  <p className="px-1 font-mono text-[10px] text-ink-muted">
                    +{dayTasks.length - 3} more
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
      </div>
    </div>
  );
}
