"use client";

import React, { useEffect, useState } from "react";
import { Task } from "@/lib/types";
import {
  formatDateKey,
  formatDuration,
  formatEndTime,
  formatShortDayMonth,
  formatTimeDisplay,
  getTodayKey,
  timeToMinutes,
} from "@/lib/dates";

interface CalendarWeekViewProps {
  weekDates: Date[];
  tasks: Task[];
  showCompleted: boolean;
  isPasteMode: boolean;
  selectedIds: Set<string>;
  onToggleSelect: (taskId: string) => void;
  onEditTask: (task: Task) => void;
  onTaskContextMenu: (e: React.MouseEvent, task: Task) => void;
  onPasteToSlot: (dateKey: string, startTime?: string) => void;
  onCreateTimedEvent: (dateKey: string, startTime: string) => void;
  onMoveTaskToSlot: (
    taskId: string,
    dateKey: string,
    startTime?: string,
    duplicate?: boolean
  ) => void;
  onResizeEvent: (taskId: string, durationMinutes: number) => void;
  onDragStart: (e: React.DragEvent, taskId: string) => void;
}

function getPriorityBg(priority?: Task["priority"]): string | undefined {
  if (priority === "high") return "rgba(239, 68, 68, 0.16)";
  if (priority === "medium") return "rgba(234, 179, 8, 0.15)";
  if (priority === "low") return "rgba(59, 130, 246, 0.15)";
  return undefined;
}

const START_HOUR = 6; // 6 AM
const END_HOUR = 23; // 11 PM
const HOUR_HEIGHT = 58; // px per hour
const HOURS = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);

export function CalendarWeekView({
  weekDates,
  tasks,
  showCompleted,
  isPasteMode,
  selectedIds,
  onToggleSelect,
  onEditTask,
  onTaskContextMenu,
  onPasteToSlot,
  onCreateTimedEvent,
  onMoveTaskToSlot,
  onResizeEvent,
  onDragStart,
}: CalendarWeekViewProps) {
  const [nowMinutes, setNowMinutes] = useState<number | null>(null);
  const [dragTarget, setDragTarget] = useState<string | null>(null);
  const [resizing, setResizing] = useState<{
    taskId: string;
    durationMinutes: number;
  } | null>(null);
  const suppressClickRef = React.useRef(false);

  const startResize = (e: React.PointerEvent, task: Task) => {
    e.stopPropagation();
    e.preventDefault();
    const startY = e.clientY;
    const baseDuration = task.durationMinutes || 60;
    const startMins = task.startTime ? timeToMinutes(task.startTime) : 0;
    const maxDuration = Math.max(15, 24 * 60 - startMins);
    let currentDuration = baseDuration;

    suppressClickRef.current = true;
    setResizing({ taskId: task.id, durationMinutes: baseDuration });

    const onPointerMove = (moveEvent: PointerEvent) => {
      const deltaY = moveEvent.clientY - startY;
      const deltaMins = (deltaY / HOUR_HEIGHT) * 60;
      const snapped = Math.round((baseDuration + deltaMins) / 15) * 15;
      currentDuration = Math.max(15, Math.min(maxDuration, snapped));
      setResizing({ taskId: task.id, durationMinutes: currentDuration });
    };

    const onPointerUp = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      onResizeEvent(task.id, currentDuration);
      setResizing(null);
      setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
  };

  useEffect(() => {
    const update = () => {
      const now = new Date();
      setNowMinutes(now.getHours() * 60 + now.getMinutes());
    };
    update();
    const timer = setInterval(update, 60000);
    return () => clearInterval(timer);
  }, []);

  const todayKey = getTodayKey();
  const totalHeight = HOURS.length * HOUR_HEIGHT;

  const showNowLine =
    nowMinutes !== null &&
    nowMinutes >= START_HOUR * 60 &&
    nowMinutes <= (END_HOUR + 1) * 60;
  const nowTop =
    showNowLine && nowMinutes !== null
      ? ((nowMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT
      : 0;

  return (
    <div className="flex w-full flex-col bg-canvas">
      {/* Scrollable horizontal wrapper for smaller screens */}
      <div className="overflow-x-auto">
        <div className="min-w-[820px]">
          {/* Sticky Day Header Row */}
          <div className="grid grid-cols-[54px_repeat(7,minmax(0,1fr))] sm:grid-cols-[64px_repeat(7,minmax(0,1fr))] border-b border-border-subtle bg-canvas">
            <div className="border-r border-border-subtle px-2 py-3 text-right font-mono text-[10px] uppercase tracking-widest text-ink-muted">
              All day
            </div>
            {weekDates.map((date) => {
              const key = formatDateKey(date);
              const isToday = key === todayKey;
              const weekday = date.toLocaleDateString(undefined, { weekday: "short" });
              const allDay = tasks
                .filter((t) => t.date === key && !t.startTime)
                .filter((t) => (showCompleted ? true : !t.done));

              return (
                <div
                  key={key}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragTarget(`allday-${key}`);
                  }}
                  onDragLeave={() => setDragTarget(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragTarget(null);
                    const taskId = e.dataTransfer.getData("text/cadence-task-id");
                    if (taskId) {
                      const copy = e.altKey || e.ctrlKey;
                      onMoveTaskToSlot(taskId, key, undefined, copy);
                    }
                  }}
                  onClick={() => {
                    if (isPasteMode) onPasteToSlot(key, undefined);
                  }}
                  className={`flex flex-col border-r border-border-subtle last:border-r-0 p-2 transition-colors ${
                    dragTarget === `allday-${key}`
                      ? "bg-accent-soft/50"
                      : isPasteMode
                        ? "hover:bg-accent-soft/40 cursor-copy"
                        : ""
                  }`}
                >
                  <div
                    className={`mb-2 flex items-baseline justify-between pb-1.5 border-b-2 ${
                      isToday ? "border-today text-today" : "border-border-strong text-ink"
                    }`}
                  >
                    <span className="text-[13px] font-bold tracking-tight">
                      {formatShortDayMonth(date)}
                    </span>
                    <span
                      className={`text-[11px] font-medium ${
                        isToday ? "text-today" : "text-ink-muted"
                      }`}
                    >
                      {isToday ? "Today" : weekday}
                    </span>
                  </div>

                  {/* All-day tasks strip */}
                  <div className="space-y-1 min-h-[24px]">
                    {allDay.map((task) => (
                      <button
                        key={task.id}
                        type="button"
                        draggable={!isPasteMode}
                        onDragStart={(e) => onDragStart(e, task.id)}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isPasteMode) {
                            onPasteToSlot(key, undefined);
                            return;
                          }
                          if (e.shiftKey) {
                            e.preventDefault();
                            onToggleSelect(task.id);
                            return;
                          }
                          onEditTask(task);
                        }}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onTaskContextMenu(e, task);
                        }}
                        className={`flex w-full items-center gap-1.5 rounded-md px-1.5 py-0.5 text-left text-[11px] font-medium transition-opacity cursor-pointer truncate ${
                          selectedIds.has(task.id) ? "ring-1 ring-today" : ""
                        } ${
                          task.done ? "line-through opacity-50" : "hover:opacity-90"
                        }`}
                        style={{
                          backgroundColor:
                            getPriorityBg(task.priority) ||
                            (task.color ? `${task.color}28` : "var(--surface-muted)"),
                          color: task.textColor || task.color || "var(--ink)",
                        }}
                      >
                        <span className="truncate">{task.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Hourly Time Grid */}
          <div className="relative grid grid-cols-[54px_repeat(7,minmax(0,1fr))] sm:grid-cols-[64px_repeat(7,minmax(0,1fr))] max-h-[calc(100vh-195px)] sm:max-h-[calc(100vh-220px)] overflow-y-auto">
            {/* Hour labels gutter */}
            <div
              className="relative border-r border-border-subtle"
              style={{ height: totalHeight }}
            >
              {HOURS.map((hour, idx) => (
                <div
                  key={hour}
                  className="absolute right-2 -translate-y-2 font-mono text-[10.5px] text-ink-muted select-none"
                  style={{ top: idx === 0 ? 8 : idx * HOUR_HEIGHT }}
                >
                  {formatTimeDisplay(`${String(hour).padStart(2, "0")}:00`)}
                </div>
              ))}
            </div>

            {/* 7 Day Columns */}
            {weekDates.map((date) => {
              const key = formatDateKey(date);
              const isToday = key === todayKey;
              const timedEvents = tasks
                .filter((t) => t.date === key && Boolean(t.startTime))
                .filter((t) => (showCompleted ? true : !t.done));

              return (
                <div
                  key={key}
                  className={`relative border-r border-border-subtle last:border-r-0 ${
                    isToday ? "bg-accent-soft/[0.06]" : ""
                  }`}
                  style={{ height: totalHeight }}
                >
                  {/* Clickable / Droppable hour slots */}
                  {HOURS.map((hour, idx) => {
                    const hh = String(hour).padStart(2, "0");
                    const slotKey = `${key}-${hh}`;
                    return (
                      <div
                        key={hour}
                        onClick={() => {
                          if (isPasteMode) {
                            onPasteToSlot(key, `${hh}:00`);
                            return;
                          }
                          onCreateTimedEvent(key, `${hh}:00`);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dragTarget !== slotKey) setDragTarget(slotKey);
                        }}
                        onDragLeave={() => setDragTarget(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setDragTarget(null);
                          const taskId = e.dataTransfer.getData("text/cadence-task-id");
                          if (taskId) {
                            const copy = e.altKey || e.ctrlKey;
                            onMoveTaskToSlot(taskId, key, `${hh}:00`, copy);
                          }
                        }}
                        style={{ top: idx * HOUR_HEIGHT, height: HOUR_HEIGHT }}
                        className={`absolute left-0 right-0 border-b border-line-ruled transition-colors ${
                          dragTarget === slotKey
                            ? "bg-accent-soft/50"
                            : isPasteMode
                              ? "cursor-copy hover:bg-accent-soft/45"
                              : "cursor-pointer hover:bg-surface-muted/35"
                        }`}
                      />
                    );
                  })}

                  {/* Current time indicator line */}
                  {isToday && showNowLine && (
                    <div
                      style={{ top: nowTop }}
                      className="pointer-events-none absolute left-0 right-0 z-20 flex items-center"
                    >
                      <span className="h-2.5 w-2.5 -ml-[5px] rounded-full bg-today shadow-sm" />
                      <div className="h-[2px] flex-1 bg-today" />
                    </div>
                  )}

                  {/* Timed Event Blocks */}
                  {timedEvents.map((task) => {
                    if (!task.startTime) return null;
                    const startMins = timeToMinutes(task.startTime);
                    const isResizingThis = resizing?.taskId === task.id;
                    const duration = isResizingThis
                      ? resizing.durationMinutes
                      : Math.max(15, task.durationMinutes || 60);
                    const top = ((startMins - START_HOUR * 60) / 60) * HOUR_HEIGHT;
                    const height = Math.max(26, (duration / 60) * HOUR_HEIGHT - 2);
                    const endTime = formatEndTime(task.startTime, duration);

                    return (
                      <div
                        key={task.id}
                        role="button"
                        tabIndex={0}
                        draggable={!isResizingThis}
                        onDragStart={(e) => {
                          e.stopPropagation();
                          onDragStart(e, task.id);
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (suppressClickRef.current) return;
                          if (isPasteMode) {
                            onPasteToSlot(key, task.startTime);
                            return;
                          }
                          if (e.shiftKey) {
                            e.preventDefault();
                            onToggleSelect(task.id);
                            return;
                          }
                          onEditTask(task);
                        }}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          onTaskContextMenu(e, task);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onEditTask(task);
                          }
                        }}
                        style={{
                          top: Math.max(0, top),
                          height,
                          backgroundColor:
                            getPriorityBg(task.priority) ||
                            (task.color ? `${task.color}30` : "var(--accent-soft)"),
                        }}
                        className={`group/event absolute left-1 right-1 z-10 flex flex-col overflow-hidden rounded-md px-2 py-1 text-left transition-[filter,box-shadow] cursor-pointer hover:brightness-110 select-none ${
                          selectedIds.has(task.id) ? "ring-2 ring-today z-20" : ""
                        } ${
                          isResizingThis ? "ring-1 ring-today z-30 shadow-md" : ""
                        } ${task.done ? "opacity-50 line-through" : ""}`}
                      >
                        <span
                          style={
                            !task.done && task.textColor
                              ? { color: task.textColor }
                              : undefined
                          }
                          className={`truncate text-[12px] font-semibold leading-tight ${
                            task.textColor && !task.done ? "" : "text-ink"
                          }`}
                        >
                          {task.title}
                        </span>
                        {height >= 34 && (
                          <span className="mt-0.5 truncate font-mono text-[10px] text-ink-secondary">
                            {formatTimeDisplay(task.startTime)} –{" "}
                            {formatTimeDisplay(endTime)} · {formatDuration(duration)}
                          </span>
                        )}

                        {/* Bottom drag-to-resize duration handle */}
                        <div
                          onPointerDown={(e) => startResize(e, task)}
                          onClick={(e) => e.stopPropagation()}
                          title="Drag to resize duration (15m steps)"
                          className="absolute bottom-0 left-0 right-0 h-2.5 cursor-ns-resize flex items-end justify-center pb-[2px] opacity-0 group-hover/event:opacity-100 transition-opacity"
                        >
                          <span className="h-[3px] w-7 rounded-full bg-ink/45" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
