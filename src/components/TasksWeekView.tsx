"use client";

import React, { useState } from "react";
import { Check, Repeat, Bell, Plus, Trash2, ChevronDown, ChevronUp } from "lucide-react";
import { BacklogList, Task } from "@/lib/types";
import {
  formatDateKey,
  formatShortDayMonth,
  formatTimeDisplay,
  getTodayKey,
} from "@/lib/dates";

interface TasksWeekViewProps {
  weekDates: Date[];
  lists: BacklogList[];
  tasks: Task[];
  showCompleted: boolean;
  isPasteMode: boolean;
  selectedIds: Set<string>;
  onToggleSelect: (taskId: string) => void;
  onAddTask: (title: string, date: string | null, listId?: string) => void;
  onToggleTask: (id: string) => void;
  onEditTask: (task: Task) => void;
  onTaskContextMenu: (e: React.MouseEvent, task: Task) => void;
  onPasteToDay: (dateKey: string) => void;
  onPasteToList: (listId: string) => void;
  onDragStart: (e: React.DragEvent, taskId: string) => void;
  onDropOnDay: (e: React.DragEvent, dateKey: string) => void;
  onDropOnList: (e: React.DragEvent, listId: string) => void;
  onAddList: (name: string) => void;
  onDeleteList: (listId: string) => void;
}

function getPriorityRowStyle(priority?: Task["priority"]): React.CSSProperties | undefined {
  if (priority === "high") {
    return { backgroundColor: "rgba(239, 68, 68, 0.11)" };
  }
  if (priority === "medium") {
    return { backgroundColor: "rgba(234, 179, 8, 0.10)" };
  }
  if (priority === "low") {
    return { backgroundColor: "rgba(59, 130, 246, 0.10)" };
  }
  return undefined;
}

interface DayColumnProps {
  date: Date;
  tasks: Task[];
  showCompleted: boolean;
  isPasteMode: boolean;
  selectedIds: Set<string>;
  onToggleSelect: (taskId: string) => void;
  lineCount: number;
  onAddTask: (title: string, dateKey: string) => void;
  onToggleTask: (id: string) => void;
  onEditTask: (task: Task) => void;
  onTaskContextMenu: (e: React.MouseEvent, task: Task) => void;
  onPasteToDay: (dateKey: string) => void;
  onDragStart: (e: React.DragEvent, taskId: string) => void;
  onDropOnDay: (e: React.DragEvent, dateKey: string) => void;
}

function RuledDayColumn({
  date,
  tasks,
  showCompleted,
  isPasteMode,
  selectedIds,
  onToggleSelect,
  lineCount,
  onAddTask,
  onToggleTask,
  onEditTask,
  onTaskContextMenu,
  onPasteToDay,
  onDragStart,
  onDropOnDay,
}: DayColumnProps) {
  const [draft, setDraft] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const dateKey = formatDateKey(date);
  const isToday = dateKey === getTodayKey();
  const weekday = date.toLocaleDateString(undefined, { weekday: "short" });

  const visibleTasks = tasks
    .filter((t) => (showCompleted ? true : !t.done))
    .sort((a, b) => Number(a.done) - Number(b.done) || a.order - b.order);

  const emptyLines = Math.max(2, lineCount - visibleTasks.length - (isAdding ? 1 : 0));

  const commitDraft = () => {
    const trimmed = draft.trim();
    if (trimmed) {
      onAddTask(trimmed, dateKey);
      setDraft("");
    }
    setIsAdding(false);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragOver) setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        onDropOnDay(e, dateKey);
      }}
      onClick={() => {
        if (isPasteMode) onPasteToDay(dateKey);
      }}
      className={`flex flex-col transition-colors ${
        isDragOver
          ? "bg-accent-soft/40 rounded-lg"
          : isPasteMode
            ? "rounded-lg ring-1 ring-dashed ring-today/50 hover:bg-accent-soft/30 cursor-copy"
            : ""
      }`}
    >
      {/* Minimal Day Header with crisp 2px underline */}
      <div
        className={`flex items-baseline justify-between pb-2.5 border-b-2 transition-colors ${
          isToday ? "border-today text-today" : "border-ink text-ink"
        }`}
      >
        <span className="text-[15px] font-bold tracking-tight">
          {formatShortDayMonth(date)}
        </span>
        <span
          className={`text-[14px] font-medium ${
            isToday ? "text-today" : "text-ink-muted"
          }`}
        >
          {isToday ? "Today" : weekday}
        </span>
      </div>

      {/* Ruled task rows */}
      <div className="flex flex-col">
        {visibleTasks.map((task) => {
          const doneSub = task.subtasks.filter((s) => s.done).length;
          return (
            <div
              key={task.id}
              draggable={!isPasteMode}
              onDragStart={(e) => onDragStart(e, task.id)}
              onClick={(e) => {
                if (isPasteMode) {
                  e.stopPropagation();
                  onPasteToDay(dateKey);
                  return;
                }
                if (e.shiftKey) {
                  e.preventDefault();
                  e.stopPropagation();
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
              style={!task.done ? getPriorityRowStyle(task.priority) : undefined}
              className={`group flex min-h-[42px] items-center gap-2 border-b border-line-ruled px-2 py-2 cursor-pointer transition-colors hover:brightness-110 ${
                selectedIds.has(task.id)
                  ? "ring-1 ring-today rounded-lg my-[2px] bg-accent-soft/50 border-b-transparent"
                  : task.priority && !task.done
                    ? "rounded-lg my-[2px] border-b-transparent"
                    : "hover:bg-surface-muted/45"
              }`}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleTask(task.id);
                }}
                aria-label={task.done ? "Mark incomplete" : "Mark complete"}
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-all cursor-pointer ${
                  task.done
                    ? "border-transparent text-white"
                    : "border-border-strong group-hover:border-ink-secondary"
                }`}
                style={
                  task.done
                    ? { backgroundColor: task.color || "var(--accent)" }
                    : task.color
                      ? { borderColor: task.color }
                      : undefined
                }
              >
                {task.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
              </button>

              <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
                <span
                  style={
                    !task.done && task.textColor
                      ? { color: task.textColor }
                      : undefined
                  }
                  className={`truncate text-[13.5px] leading-snug ${
                    task.done
                      ? "line-through text-ink-muted"
                      : task.textColor
                        ? "font-medium"
                        : "text-ink font-normal"
                  }`}
                >
                  {task.title}
                </span>

                <div className="flex items-center gap-1.5 shrink-0 text-[10.5px] font-mono text-ink-muted">
                  {task.priority === "high" && (
                    <span className="h-1.5 w-1.5 rounded-full bg-red-500" title="High priority" />
                  )}
                  {task.priority === "medium" && (
                    <span className="h-1.5 w-1.5 rounded-full bg-yellow-500" title="Medium priority" />
                  )}
                  {task.tags && task.tags.length > 0 && (
                    <span className="opacity-70">#{task.tags[0]}</span>
                  )}
                  {task.startTime && (
                    <span className="opacity-80">
                      {formatTimeDisplay(task.startTime)}
                    </span>
                  )}
                  {task.subtasks.length > 0 && (
                    <span>
                      {doneSub}/{task.subtasks.length}
                    </span>
                  )}
                  {task.recurrence !== "none" && <Repeat className="h-2.5 w-2.5" />}
                  {task.reminderTime && <Bell className="h-2.5 w-2.5" />}
                </div>
              </div>
            </div>
          );
        })}

        {/* Active inline input row */}
        {isAdding && (
          <div className="flex min-h-[42px] items-center border-b border-today px-1 py-2">
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitDraft}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const trimmed = draft.trim();
                  if (trimmed) {
                    onAddTask(trimmed, dateKey);
                    setDraft("");
                  }
                } else if (e.key === "Escape") {
                  setDraft("");
                  setIsAdding(false);
                }
              }}
              placeholder="Write a task…"
              className="w-full bg-transparent text-[13.5px] text-ink placeholder:text-ink-muted focus:outline-none"
            />
          </div>
        )}

        {/* Clickable blank ruled lines */}
        {Array.from({ length: emptyLines }).map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => {
              if (isPasteMode) {
                onPasteToDay(dateKey);
                return;
              }
              setIsAdding(true);
            }}
            aria-label={`Add task on ${formatShortDayMonth(date)}`}
            className={`h-[42px] w-full border-b border-line-ruled text-left transition-colors hover:bg-surface-muted/30 ${
              isPasteMode ? "cursor-copy" : "cursor-text"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

export function TasksWeekView({
  weekDates,
  lists,
  tasks,
  showCompleted,
  isPasteMode,
  selectedIds,
  onToggleSelect,
  onAddTask,
  onToggleTask,
  onEditTask,
  onTaskContextMenu,
  onPasteToDay,
  onPasteToList,
  onDragStart,
  onDropOnDay,
  onDropOnList,
  onAddList,
  onDeleteList,
}: TasksWeekViewProps) {
  const [somedayDrafts, setSomedayDrafts] = useState<Record<string, string>>({});
  const [activeListId, setActiveListId] = useState<string | null>(null);
  const [dragOverListId, setDragOverListId] = useState<string | null>(null);
  const [addingList, setAddingList] = useState(false);
  const [newListName, setNewListName] = useState("");
  const [showEarlierMobile, setShowEarlierMobile] = useState(false);

  const todayKey = getTodayKey();
  const todayIdx = weekDates.findIndex((d) => formatDateKey(d) === todayKey);
  const earlierMobileDates = todayIdx > 0 ? weekDates.slice(0, todayIdx) : [];
  const upcomingMobileDates = todayIdx > 0 ? weekDates.slice(todayIdx) : weekDates;
  const earlierOpenCount = earlierMobileDates.reduce((sum, d) => {
    const k = formatDateKey(d);
    return sum + tasks.filter((t) => t.date === k && !t.done).length;
  }, 0);

  const monToFri = weekDates.slice(0, 5);
  const sat = weekDates[5];
  const sun = weekDates[6];

  const handleCommitSomeday = (listId: string) => {
    const trimmed = (somedayDrafts[listId] || "").trim();
    if (trimmed) {
      onAddTask(trimmed, null, listId);
      setSomedayDrafts((prev) => ({ ...prev, [listId]: "" }));
    }
    setActiveListId(null);
  };

  return (
    <div className="space-y-8 sm:space-y-12 pb-24">
      {/* Mobile-only layout (< sm): Today first, earlier days tucked behind a sleek anchor */}
      <div className="sm:hidden space-y-6">
        {earlierMobileDates.length > 0 && (
          <div>
            <button
              type="button"
              onClick={() => setShowEarlierMobile((v) => !v)}
              className="flex w-full items-center justify-between rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-xs font-medium text-ink-secondary hover:border-border-strong hover:text-ink cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2">
                {showEarlierMobile ? (
                  <ChevronUp className="h-3.5 w-3.5 text-ink-muted" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-ink-muted" />
                )}
                <span>
                  {showEarlierMobile ? "Hide earlier days" : "Show earlier days"} (
                  {earlierMobileDates.length})
                </span>
              </span>
              {earlierOpenCount > 0 && !showEarlierMobile && (
                <span className="rounded-full bg-accent-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-today">
                  {earlierOpenCount} open
                </span>
              )}
            </button>

            {showEarlierMobile && (
              <div className="mt-5 space-y-6 animate-pop">
                {earlierMobileDates.map((date) => {
                  const key = formatDateKey(date);
                  return (
                    <RuledDayColumn
                      key={key}
                      date={date}
                      tasks={tasks.filter((t) => t.date === key)}
                      showCompleted={showCompleted}
                      isPasteMode={isPasteMode}
                      selectedIds={selectedIds}
                      onToggleSelect={onToggleSelect}
                      lineCount={4}
                      onAddTask={(title, dk) => onAddTask(title, dk)}
                      onToggleTask={onToggleTask}
                      onEditTask={onEditTask}
                      onTaskContextMenu={onTaskContextMenu}
                      onPasteToDay={onPasteToDay}
                      onDragStart={onDragStart}
                      onDropOnDay={onDropOnDay}
                    />
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="space-y-6">
          {upcomingMobileDates.map((date) => {
            const key = formatDateKey(date);
            const isToday = key === todayKey;
            return (
              <RuledDayColumn
                key={key}
                date={date}
                tasks={tasks.filter((t) => t.date === key)}
                showCompleted={showCompleted}
                isPasteMode={isPasteMode}
                selectedIds={selectedIds}
                onToggleSelect={onToggleSelect}
                lineCount={isToday ? 7 : 4}
                onAddTask={(title, dk) => onAddTask(title, dk)}
                onToggleTask={onToggleTask}
                onEditTask={onEditTask}
                onTaskContextMenu={onTaskContextMenu}
                onPasteToDay={onPasteToDay}
                onDragStart={onDragStart}
                onDropOnDay={onDropOnDay}
              />
            );
          })}
        </div>
      </div>

      {/* Tablet & Desktop 6-Column Ruled Weekly Grid (Mon–Fri, Sat+Sun stacked in col 6) */}
      <div className="hidden sm:grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-3 xl:grid-cols-6">
        {monToFri.map((date) => {
          const key = formatDateKey(date);
          return (
            <RuledDayColumn
              key={key}
              date={date}
              tasks={tasks.filter((t) => t.date === key)}
              showCompleted={showCompleted}
              isPasteMode={isPasteMode}
              selectedIds={selectedIds}
              onToggleSelect={onToggleSelect}
              lineCount={10}
              onAddTask={(title, dk) => onAddTask(title, dk)}
              onToggleTask={onToggleTask}
              onEditTask={onEditTask}
              onTaskContextMenu={onTaskContextMenu}
              onPasteToDay={onPasteToDay}
              onDragStart={onDragStart}
              onDropOnDay={onDropOnDay}
            />
          );
        })}

        {/* Column 6: Saturday stacked over Sunday */}
        <div className="flex flex-col gap-6">
          {sat && (
            <RuledDayColumn
              date={sat}
              tasks={tasks.filter((t) => t.date === formatDateKey(sat))}
              showCompleted={showCompleted}
              isPasteMode={isPasteMode}
              selectedIds={selectedIds}
              onToggleSelect={onToggleSelect}
              lineCount={4}
              onAddTask={(title, dk) => onAddTask(title, dk)}
              onToggleTask={onToggleTask}
              onEditTask={onEditTask}
              onTaskContextMenu={onTaskContextMenu}
              onPasteToDay={onPasteToDay}
              onDragStart={onDragStart}
              onDropOnDay={onDropOnDay}
            />
          )}
          {sun && (
            <RuledDayColumn
              date={sun}
              tasks={tasks.filter((t) => t.date === formatDateKey(sun))}
              showCompleted={showCompleted}
              isPasteMode={isPasteMode}
              selectedIds={selectedIds}
              onToggleSelect={onToggleSelect}
              lineCount={4}
              onAddTask={(title, dk) => onAddTask(title, dk)}
              onToggleTask={onToggleTask}
              onEditTask={onEditTask}
              onTaskContextMenu={onTaskContextMenu}
              onPasteToDay={onPasteToDay}
              onDragStart={onDragStart}
              onDropOnDay={onDropOnDay}
            />
          )}
        </div>
      </div>

      {/* Someday / Backlog Ruled Columns Below */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h2 className="text-[19px] font-bold tracking-tight text-ink-muted">
              Someday
            </h2>
            {addingList ? (
              <div className="flex items-center gap-1.5 border-b border-today pb-0.5">
                <input
                  autoFocus
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && newListName.trim()) {
                      onAddList(newListName.trim());
                      setNewListName("");
                      setAddingList(false);
                    } else if (e.key === "Escape") {
                      setNewListName("");
                      setAddingList(false);
                    }
                  }}
                  placeholder="New column name…"
                  className="bg-transparent text-xs text-ink placeholder:text-ink-muted focus:outline-none w-36"
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAddingList(true)}
                title="Add Someday column"
                className="flex h-6 w-6 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-x-6 gap-y-8 md:grid-cols-3">
          {lists.map((list, idx) => {
            const listTasks = tasks
              .filter(
                (t) =>
                  t.date === null &&
                  (t.listId === list.id || (!t.listId && idx === 0))
              )
              .filter((t) => (showCompleted ? true : !t.done))
              .sort((a, b) => Number(a.done) - Number(b.done) || a.order - b.order);

            const isOver = dragOverListId === list.id;
            const isAddingHere = activeListId === list.id;
            const emptyLines = Math.max(2, 4 - listTasks.length - (isAddingHere ? 1 : 0));

            return (
              <div
                key={list.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverListId !== list.id) setDragOverListId(list.id);
                }}
                onDragLeave={() => setDragOverListId(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverListId(null);
                  onDropOnList(e, list.id);
                }}
                onClick={() => {
                  if (isPasteMode) onPasteToList(list.id);
                }}
                className={`transition-colors ${
                  isOver
                    ? "bg-accent-soft/40 rounded-lg"
                    : isPasteMode
                      ? "rounded-lg ring-1 ring-dashed ring-today/50 hover:bg-accent-soft/30 cursor-copy"
                      : ""
                }`}
              >
                <div className="group/colhdr flex items-center justify-between border-b border-line-ruled pb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    {list.name}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[10.5px] text-ink-muted/75">
                      {listTasks.filter((t) => !t.done).length}
                    </span>
                    {lists.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteList(list.id);
                        }}
                        title={`Delete ${list.name} column`}
                        aria-label={`Delete ${list.name} column`}
                        className="rounded p-0.5 text-ink-muted/70 sm:opacity-0 sm:group-hover/colhdr:opacity-100 hover:text-red-500 transition-all cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {listTasks.map((task) => (
                  <div
                    key={task.id}
                    draggable={!isPasteMode}
                    onDragStart={(e) => onDragStart(e, task.id)}
                    onClick={(e) => {
                      if (isPasteMode) {
                        e.stopPropagation();
                        onPasteToList(list.id);
                        return;
                      }
                      if (e.shiftKey) {
                        e.preventDefault();
                        e.stopPropagation();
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
                    style={!task.done ? getPriorityRowStyle(task.priority) : undefined}
                    className={`group flex min-h-[40px] items-center gap-2 border-b border-line-ruled px-2 py-2 cursor-pointer transition-colors ${
                      selectedIds.has(task.id)
                        ? "ring-1 ring-today rounded-lg my-[2px] bg-accent-soft/50 border-b-transparent"
                        : task.priority && !task.done
                          ? "rounded-lg my-[2px] border-b-transparent hover:brightness-110"
                          : "hover:bg-surface-muted/45"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleTask(task.id);
                      }}
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border cursor-pointer ${
                        task.done
                          ? "border-transparent text-white"
                          : "border-border-strong group-hover:border-ink-secondary"
                      }`}
                      style={
                        task.done
                          ? { backgroundColor: task.color || "var(--accent)" }
                          : task.color
                            ? { borderColor: task.color }
                            : undefined
                      }
                    >
                      {task.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                    </button>
                    <span
                      style={
                        !task.done && task.textColor
                          ? { color: task.textColor }
                          : undefined
                      }
                      className={`truncate text-[13.5px] ${
                        task.done
                          ? "line-through text-ink-muted"
                          : task.textColor
                            ? "font-medium"
                            : "text-ink"
                      }`}
                    >
                      {task.title}
                    </span>
                  </div>
                ))}

                {isAddingHere && (
                  <div className="flex min-h-[40px] items-center border-b border-today px-1 py-2">
                    <input
                      autoFocus
                      value={somedayDrafts[list.id] || ""}
                      onChange={(e) =>
                        setSomedayDrafts((prev) => ({
                          ...prev,
                          [list.id]: e.target.value,
                        }))
                      }
                      onBlur={() => handleCommitSomeday(list.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          const trimmed = (somedayDrafts[list.id] || "").trim();
                          if (trimmed) {
                            onAddTask(trimmed, null, list.id);
                            setSomedayDrafts((prev) => ({ ...prev, [list.id]: "" }));
                          }
                        } else if (e.key === "Escape") {
                          setActiveListId(null);
                        }
                      }}
                      placeholder={`Add to ${list.name}…`}
                      className="w-full bg-transparent text-[13.5px] text-ink placeholder:text-ink-muted focus:outline-none"
                    />
                  </div>
                )}

                {Array.from({ length: emptyLines }).map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      if (isPasteMode) {
                        onPasteToList(list.id);
                        return;
                      }
                      setActiveListId(list.id);
                    }}
                    aria-label={`Add item to ${list.name}`}
                    className={`h-[40px] w-full border-b border-line-ruled text-left transition-colors hover:bg-surface-muted/30 ${
                      isPasteMode ? "cursor-copy" : "cursor-text"
                    }`}
                  />
                ))}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
