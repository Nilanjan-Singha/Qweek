"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Calendar,
  Clock,
  Maximize2,
  Minimize2,
  Check,
  ListChecks,
  Repeat,
  Droplet,
  Bell,
  MoreVertical,
  Plus,
  X,
  Trash2,
  Copy,
  Flag,
  Tag,
  Inbox,
} from "lucide-react";
import {
  BacklogList,
  RecurrenceType,
  Subtask,
  Task,
  TaskPriority,
} from "@/lib/types";
import { EDITORIAL_COLORS } from "@/lib/defaults";
import { formatDuration, formatTimeDisplay, parseDateKey } from "@/lib/dates";

interface TaskEditorModalProps {
  task: Task | null;
  lists: BacklogList[];
  onClose: () => void;
  onSave: (updated: Task) => void;
  onDelete: (id: string) => void;
  onDuplicate: (task: Task) => void;
  onNavigateTask?: (dir: -1 | 1, currentDraft: Task | null) => void;
}

type OpenPopover =
  | null
  | "date"
  | "time"
  | "recurrence"
  | "color"
  | "reminder"
  | "priority"
  | "tags"
  | "more";

const RECURRENCE_OPTIONS: { value: RecurrenceType; label: string }[] = [
  { value: "none", label: "No repeat" },
  { value: "daily", label: "Daily" },
  { value: "weekdays", label: "Weekdays (Mon–Fri)" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

const PRIORITY_OPTIONS: { value: TaskPriority; label: string; color: string }[] = [
  { value: "none", label: "None", color: "var(--ink-muted)" },
  { value: "low", label: "Low", color: "#3B82F6" },
  { value: "medium", label: "Medium", color: "#EAB308" },
  { value: "high", label: "High", color: "#EF4444" },
];

export function TaskEditorModal({
  task,
  lists,
  onClose,
  onSave,
  onDelete,
  onDuplicate,
  onNavigateTask,
}: TaskEditorModalProps) {
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState<string>("");
  const [listId, setListId] = useState<string>(lists[0]?.id || "inbox");
  const [startTime, setStartTime] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [reminderTime, setReminderTime] = useState("");
  const [color, setColor] = useState<string | undefined>(undefined);
  const [textColor, setTextColor] = useState<string | undefined>(undefined);
  const [recurrence, setRecurrence] = useState<RecurrenceType>("none");
  const [priority, setPriority] = useState<TaskPriority>("none");
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState("");
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newSubtask, setNewSubtask] = useState("");
  const [done, setDone] = useState(false);

  const [expanded, setExpanded] = useState(false);
  const [showSubtasks, setShowSubtasks] = useState(false);
  const [openPopover, setOpenPopover] = useState<OpenPopover>(null);

  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setNotes(task.notes || "");
    setDate(task.date || "");
    setListId(task.listId || lists[0]?.id || "inbox");
    setStartTime(task.startTime || "");
    setDurationMinutes(task.durationMinutes || 60);
    setReminderTime(task.reminderTime || "");
    setColor(task.color);
    setTextColor(task.textColor);
    setRecurrence(task.recurrence);
    setPriority(task.priority || "none");
    setTags(task.tags || []);
    setNewTag("");
    setSubtasks(task.subtasks || []);
    setNewSubtask("");
    setDone(task.done);
    setShowSubtasks((task.subtasks || []).length > 0);
    setExpanded(false);
    setOpenPopover(null);
  }, [task, lists]);

  const buildUpdatedTask = (): Task | null => {
    if (!task) return null;
    const trimmed = title.trim();
    if (!trimmed) return null;
    return {
      ...task,
      title: trimmed,
      notes: notes.trim() || undefined,
      date: date || null,
      listId: date ? undefined : listId,
      startTime: startTime || undefined,
      durationMinutes: startTime ? Number(durationMinutes) || 60 : undefined,
      reminderTime: reminderTime || undefined,
      color,
      textColor,
      recurrence,
      priority: priority === "none" ? undefined : priority,
      tags: tags.length > 0 ? tags : undefined,
      subtasks,
      done,
      rolledOverFrom: date === task.date ? task.rolledOverFrom : undefined,
    };
  };

  const handleSaveAndClose = () => {
    const updated = buildUpdatedTask();
    if (updated) onSave(updated);
    onClose();
  };

  useEffect(() => {
    if (!task) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if (e.key === "Escape") {
        if (openPopover) {
          setOpenPopover(null);
        } else {
          handleSaveAndClose();
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        handleSaveAndClose();
        return;
      }

      // Non-typing shortcuts inside task card modal
      if (!isTyping && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (e.key === "ArrowLeft" && onNavigateTask) {
          e.preventDefault();
          onNavigateTask(-1, buildUpdatedTask());
        } else if (e.key === "ArrowRight" && onNavigateTask) {
          e.preventDefault();
          onNavigateTask(1, buildUpdatedTask());
        } else if (e.key.toLowerCase() === "c") {
          e.preventDefault();
          setDone((v) => !v);
        } else if (e.key === "Backspace" || e.key === "Delete") {
          e.preventDefault();
          onDelete(task.id);
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  if (!task) return null;

  const formattedDate = date
    ? parseDateKey(date).toLocaleDateString(undefined, {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : lists.find((l) => l.id === listId)?.name || "Someday";

  const handleAddSubtask = () => {
    const trimmed = newSubtask.trim();
    if (!trimmed) return;
    setSubtasks((prev) => [
      ...prev,
      {
        id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: trimmed,
        done: false,
      },
    ]);
    setNewSubtask("");
  };

  const handleAddTag = () => {
    const cleaned = newTag.trim().replace(/^#/, "").toLowerCase();
    if (!cleaned || tags.includes(cleaned)) {
      setNewTag("");
      return;
    }
    setTags((prev) => [...prev, cleaned]);
    setNewTag("");
  };

  const togglePopover = (name: OpenPopover) => {
    setOpenPopover((prev) => (prev === name ? null : name));
  };

  const activePriorityObj = PRIORITY_OPTIONS.find((p) => p.value === priority);
  const doneSub = subtasks.filter((s) => s.done).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Subtle dark backdrop */}
      <div
        onClick={handleSaveAndClose}
        className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
      />

      {/* Sleek matte card matching screenshot + Expand mode */}
      <div
        ref={cardRef}
        className={`relative z-10 flex flex-col rounded-[28px] border border-border-subtle bg-surface-elevated shadow-[var(--shadow-elevated)] transition-all duration-200 ${
          expanded
            ? "w-full max-w-[760px] min-h-[540px] max-h-[90vh]"
            : "w-full max-w-[500px] min-h-[360px] max-h-[86vh]"
        }`}
      >
        {/* Top bar: Date · Time · Expand */}
        <div className="relative flex items-center justify-between px-7 pt-6 pb-3">
          <div className="flex items-center gap-3">
            {/* Date Picker Trigger */}
            <button
              type="button"
              onClick={() => togglePopover("date")}
              className="inline-flex items-center gap-2 rounded-lg px-1.5 py-1 text-[13.5px] font-medium text-ink hover:bg-surface-muted transition-colors cursor-pointer"
            >
              <Calendar className="h-4 w-4 text-ink-secondary" />
              <span>{formattedDate}</span>
            </button>

            {/* Time Block Trigger */}
            <button
              type="button"
              onClick={() => togglePopover("time")}
              title="Set time block"
              className={`inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-[13px] transition-colors cursor-pointer ${
                startTime
                  ? "text-today bg-accent-soft font-mono text-[12px]"
                  : "text-ink-muted hover:text-ink hover:bg-surface-muted"
              }`}
            >
              <Clock className="h-4 w-4" />
              {startTime && (
                <span>
                  {formatTimeDisplay(startTime)} · {formatDuration(durationMinutes)}
                </span>
              )}
            </button>
          </div>

          {/* Expand / Collapse button */}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[13px] font-medium text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors cursor-pointer"
          >
            {expanded ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                <span>Compact</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" />
                <span>Expand</span>
              </>
            )}
          </button>

          {/* Popover: Date & Backlog */}
          {openPopover === "date" && (
            <div className="absolute left-4 sm:left-7 top-14 z-30 w-[260px] max-w-[calc(100%-32px)] rounded-2xl border border-border-strong bg-surface p-3.5 shadow-[var(--shadow-elevated)] space-y-3">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-widest text-ink-muted">
                  Schedule Date
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setOpenPopover(null);
                  }}
                  className="w-full rounded-xl border border-border-subtle bg-surface-elevated px-2.5 py-2 text-xs text-ink focus:border-today focus:outline-none"
                />
              </div>
              <div className="border-t border-border-subtle pt-2.5">
                <label className="mb-1.5 flex items-center gap-1 font-mono text-[10px] uppercase tracking-widest text-ink-muted">
                  <Inbox className="h-3 w-3" />
                  Or move to Someday
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {lists.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => {
                        setDate("");
                        setListId(l.id);
                        setOpenPopover(null);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                        !date && listId === l.id
                          ? "bg-ink text-canvas"
                          : "bg-surface-muted text-ink-secondary hover:text-ink"
                      }`}
                    >
                      {l.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Popover: Time block */}
          {openPopover === "time" && (
            <div className="absolute left-4 sm:left-40 top-14 z-30 w-[230px] max-w-[calc(100%-32px)] rounded-2xl border border-border-strong bg-surface p-3.5 shadow-[var(--shadow-elevated)] space-y-2.5">
              <label className="block font-mono text-[10px] uppercase tracking-widest text-ink-muted">
                Time Block
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-xl border border-border-subtle bg-surface-elevated px-2.5 py-2 text-xs text-ink focus:border-today focus:outline-none"
              />
              {startTime && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-ink-muted">Duration</span>
                  <select
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="rounded-lg border border-border-subtle bg-surface-elevated px-2 py-1 text-xs text-ink focus:outline-none"
                  >
                    <option value={15}>15 min</option>
                    <option value={30}>30 min</option>
                    <option value={45}>45 min</option>
                    <option value={60}>1 hour</option>
                    <option value={90}>1.5 hours</option>
                    <option value={120}>2 hours</option>
                  </select>
                </div>
              )}
              <div className="flex justify-between pt-1">
                {startTime ? (
                  <button
                    type="button"
                    onClick={() => {
                      setStartTime("");
                      setOpenPopover(null);
                    }}
                    className="text-xs text-ink-muted hover:text-ink cursor-pointer"
                  >
                    Clear time
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => setOpenPopover(null)}
                  className="rounded-lg bg-ink px-2.5 py-1 text-xs font-medium text-canvas cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Main Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-7 py-2 flex flex-col">
          {/* Bold borderless title + circular check button on the right */}
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-border-subtle">
            <input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSaveAndClose();
                }
              }}
              placeholder="What needs to be done?"
              style={textColor && !done ? { color: textColor } : undefined}
              className={`w-full bg-transparent text-[22px] sm:text-[24px] font-bold tracking-tight placeholder:text-ink-muted/70 focus:outline-none ${
                done ? "line-through text-ink-muted" : textColor ? "" : "text-ink"
              }`}
            />
            <button
              type="button"
              onClick={() => setDone((v) => !v)}
              aria-label={done ? "Mark incomplete" : "Mark complete"}
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-all cursor-pointer ${
                done
                  ? "border-transparent text-white animate-pop"
                  : "border-ink-secondary hover:border-ink"
              }`}
              style={
                done
                  ? { backgroundColor: color || "var(--accent)" }
                  : color
                    ? { borderColor: color }
                    : undefined
              }
            >
              <Check
                className={`h-3.5 w-3.5 stroke-[3] ${
                  done ? "opacity-100" : "opacity-75"
                }`}
              />
            </button>
          </div>

          {/* Active metadata pills (only shown when set) */}
          {(priority !== "none" ||
            recurrence !== "none" ||
            reminderTime ||
            color ||
            tags.length > 0) && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {color && (
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                  style={{
                    backgroundColor: `${color}22`,
                    color,
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: color }}
                  />
                  Color
                </span>
              )}
              {priority !== "none" && activePriorityObj && (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium bg-surface-muted text-ink-secondary"
                >
                  <Flag
                    className="h-2.5 w-2.5"
                    style={{ color: activePriorityObj.color }}
                  />
                  {activePriorityObj.label}
                </span>
              )}
              {recurrence !== "none" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary capitalize">
                  <Repeat className="h-2.5 w-2.5" />
                  {recurrence}
                </span>
              )}
              {reminderTime && (
                <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2.5 py-0.5 font-mono text-[11px] text-ink-secondary">
                  <Bell className="h-2.5 w-2.5" />
                  {formatTimeDisplay(reminderTime)}
                </span>
              )}
              {tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() =>
                    setTags((prev) => prev.filter((item) => item !== tag))
                  }
                  title="Click to remove tag"
                  className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-medium text-ink-secondary hover:text-ink cursor-pointer"
                >
                  #{tag}
                  <X className="h-2.5 w-2.5 opacity-60" />
                </button>
              ))}
            </div>
          )}

          {/* Airy borderless notes area */}
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={expanded ? 7 : 4}
            placeholder="Add some extra notes here…"
            className="mt-4 w-full flex-1 resize-none bg-transparent text-[14.5px] leading-relaxed text-ink-secondary placeholder:text-ink-muted/70 focus:outline-none"
          />

          {/* Inline Subtasks section (toggled from toolbar icon or when task has subtasks) */}
          {showSubtasks && (
            <div className="mt-3 border-t border-border-subtle pt-3 pb-1 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10.5px] uppercase tracking-widest text-ink-muted">
                  Subtasks ({doneSub}/{subtasks.length})
                </span>
              </div>
              {subtasks.map((sub) => (
                <div
                  key={sub.id}
                  className="group flex items-center gap-2.5 py-1"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setSubtasks((prev) =>
                        prev.map((item) =>
                          item.id === sub.id ? { ...item, done: !item.done } : item
                        )
                      )
                    }
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border cursor-pointer ${
                      sub.done
                        ? "border-transparent bg-accent text-white"
                        : "border-border-strong hover:border-ink"
                    }`}
                  >
                    {sub.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                  </button>
                  <input
                    value={sub.title}
                    onChange={(e) =>
                      setSubtasks((prev) =>
                        prev.map((item) =>
                          item.id === sub.id
                            ? { ...item, title: e.target.value }
                            : item
                        )
                      )
                    }
                    className={`flex-1 bg-transparent text-[13.5px] focus:outline-none ${
                      sub.done ? "line-through text-ink-muted" : "text-ink"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setSubtasks((prev) => prev.filter((item) => item.id !== sub.id))
                    }
                    className="opacity-0 group-hover:opacity-100 text-ink-muted hover:text-ink cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <div className="flex items-center gap-2 py-1">
                <Plus className="h-4 w-4 text-ink-muted shrink-0" />
                <input
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddSubtask();
                    }
                  }}
                  placeholder="Add a subtask…"
                  className="flex-1 bg-transparent text-[13.5px] text-ink placeholder:text-ink-muted/70 focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* Minimal Bottom Icon Toolbar matching screenshot + Priority & Tags extras */}
        <div className="relative flex items-center justify-between px-6 py-4">
          {/* Subtasks toggle */}
          <button
            type="button"
            onClick={() => setShowSubtasks((v) => !v)}
            title="Subtasks checklist"
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${
              showSubtasks
                ? "bg-surface-muted text-ink"
                : "text-ink-muted hover:bg-surface-muted hover:text-ink"
            }`}
          >
            <ListChecks className="h-[18px] w-[18px]" />
          </button>

          {/* Recurrence */}
          <button
            type="button"
            onClick={() => togglePopover("recurrence")}
            title="Repeat schedule"
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${
              recurrence !== "none" || openPopover === "recurrence"
                ? "bg-surface-muted text-today"
                : "text-ink-muted hover:bg-surface-muted hover:text-ink"
            }`}
          >
            <Repeat className="h-[18px] w-[18px]" />
          </button>

          {/* Color droplet */}
          <button
            type="button"
            onClick={() => togglePopover("color")}
            title="Color tag"
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${
              openPopover === "color"
                ? "bg-surface-muted text-ink"
                : "text-ink-muted hover:bg-surface-muted hover:text-ink"
            }`}
          >
            <Droplet
              className="h-[18px] w-[18px]"
              style={color ? { color, fill: color } : undefined}
            />
          </button>

          {/* Reminder bell */}
          <button
            type="button"
            onClick={() => togglePopover("reminder")}
            title="Reminder time"
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${
              reminderTime || openPopover === "reminder"
                ? "bg-surface-muted text-today"
                : "text-ink-muted hover:bg-surface-muted hover:text-ink"
            }`}
          >
            <Bell className="h-[18px] w-[18px]" />
          </button>

          {/* Extra: Priority flag */}
          <button
            type="button"
            onClick={() => togglePopover("priority")}
            title="Priority level"
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${
              openPopover === "priority"
                ? "bg-surface-muted text-ink"
                : "text-ink-muted hover:bg-surface-muted hover:text-ink"
            }`}
          >
            <Flag
              className="h-[18px] w-[18px]"
              style={
                priority !== "none" && activePriorityObj
                  ? { color: activePriorityObj.color }
                  : undefined
              }
            />
          </button>

          {/* Extra: Tags */}
          <button
            type="button"
            onClick={() => togglePopover("tags")}
            title="Tags / labels"
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${
              tags.length > 0 || openPopover === "tags"
                ? "bg-surface-muted text-ink"
                : "text-ink-muted hover:bg-surface-muted hover:text-ink"
            }`}
          >
            <Tag className="h-[18px] w-[18px]" />
          </button>

          {/* More menu */}
          <button
            type="button"
            onClick={() => togglePopover("more")}
            title="More options"
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors cursor-pointer ${
              openPopover === "more"
                ? "bg-surface-muted text-ink"
                : "text-ink-muted hover:bg-surface-muted hover:text-ink"
            }`}
          >
            <MoreVertical className="h-[18px] w-[18px]" />
          </button>

          {/* Popover: Recurrence */}
          {openPopover === "recurrence" && (
            <div className="absolute left-12 bottom-16 z-30 w-[200px] rounded-2xl border border-border-strong bg-surface p-1.5 shadow-[var(--shadow-elevated)]">
              {RECURRENCE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setRecurrence(opt.value);
                    setOpenPopover(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium cursor-pointer transition-colors ${
                    recurrence === opt.value
                      ? "bg-surface-muted text-ink"
                      : "text-ink-secondary hover:bg-surface-muted/60 hover:text-ink"
                  }`}
                >
                  <span>{opt.label}</span>
                  {recurrence === opt.value && <Check className="h-3.5 w-3.5 text-today" />}
                </button>
              ))}
            </div>
          )}

          {/* Popover: Color picker (Accent + Text color) */}
          {openPopover === "color" && (
            <div className="absolute left-1/2 -translate-x-1/2 bottom-16 z-30 w-[264px] rounded-2xl border border-border-strong bg-surface p-3.5 shadow-[var(--shadow-elevated)] space-y-3.5">
              {/* Accent / Tag Color */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-ink-muted">
                    Accent Color
                  </span>
                  {color && (
                    <button
                      type="button"
                      onClick={() => setColor(undefined)}
                      className="text-[11px] text-ink-muted hover:text-ink cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {EDITORIAL_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.name}
                      onClick={() => setColor(c.hex)}
                      className="flex h-7 w-7 items-center justify-center rounded-full hover:scale-110 transition-transform cursor-pointer"
                      style={{ backgroundColor: c.hex }}
                    >
                      {color?.toLowerCase() === c.hex.toLowerCase() && (
                        <Check className="h-3.5 w-3.5 text-white stroke-[3]" />
                      )}
                    </button>
                  ))}
                  <label
                    title="Pick any hex color"
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-dashed border-border-strong cursor-pointer hover:border-ink"
                  >
                    <Plus className="h-3.5 w-3.5 text-ink-muted" />
                    <input
                      type="color"
                      value={color || "#3B82F6"}
                      onChange={(e) => setColor(e.target.value)}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              {/* Text Color */}
              <div className="border-t border-border-subtle pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-ink-muted">
                    Text Color
                  </span>
                  {textColor && (
                    <button
                      type="button"
                      onClick={() => setTextColor(undefined)}
                      className="text-[11px] text-ink-muted hover:text-ink cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {[
                    { name: "Coral", hex: "#F87171" },
                    { name: "Amber", hex: "#FBBF24" },
                    { name: "Mint", hex: "#34D399" },
                    { name: "Sky", hex: "#60A5FA" },
                    { name: "Lavender", hex: "#C084FC" },
                    { name: "Pink", hex: "#F472B6" },
                    { name: "Peach", hex: "#FB923C" },
                    { name: "Teal", hex: "#2DD4BF" },
                  ].map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={`Text: ${c.name}`}
                      onClick={() => setTextColor(c.hex)}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 text-[11px] font-bold hover:scale-110 transition-transform cursor-pointer"
                      style={{ color: c.hex, backgroundColor: `${c.hex}20` }}
                    >
                      {textColor?.toLowerCase() === c.hex.toLowerCase() ? (
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      ) : (
                        "A"
                      )}
                    </button>
                  ))}
                  <label
                    title="Custom text color"
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-dashed border-border-strong text-[11px] font-bold text-ink-muted cursor-pointer hover:border-ink hover:text-ink"
                  >
                    +
                    <input
                      type="color"
                      value={textColor || "#60A5FA"}
                      onChange={(e) => setTextColor(e.target.value)}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Popover: Reminder */}
          {openPopover === "reminder" && (
            <div className="absolute right-24 bottom-16 z-30 w-[210px] rounded-2xl border border-border-strong bg-surface p-3.5 shadow-[var(--shadow-elevated)] space-y-2.5">
              <label className="block font-mono text-[10px] uppercase tracking-widest text-ink-muted">
                Reminder Time
              </label>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="w-full rounded-xl border border-border-subtle bg-surface-elevated px-2.5 py-2 text-xs text-ink focus:border-today focus:outline-none"
              />
              <div className="flex justify-between">
                {reminderTime ? (
                  <button
                    type="button"
                    onClick={() => {
                      setReminderTime("");
                      setOpenPopover(null);
                    }}
                    className="text-xs text-ink-muted hover:text-ink cursor-pointer"
                  >
                    Clear
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => setOpenPopover(null)}
                  className="rounded-lg bg-ink px-2.5 py-1 text-xs font-medium text-canvas cursor-pointer"
                >
                  Set
                </button>
              </div>
            </div>
          )}

          {/* Popover: Priority */}
          {openPopover === "priority" && (
            <div className="absolute right-16 bottom-16 z-30 w-[160px] rounded-2xl border border-border-strong bg-surface p-1.5 shadow-[var(--shadow-elevated)]">
              {PRIORITY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    setPriority(opt.value);
                    setOpenPopover(null);
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink cursor-pointer"
                >
                  <Flag className="h-3.5 w-3.5" style={{ color: opt.color }} />
                  <span className="flex-1 text-left">{opt.label}</span>
                  {priority === opt.value && <Check className="h-3 w-3 text-today" />}
                </button>
              ))}
            </div>
          )}

          {/* Popover: Tags */}
          {openPopover === "tags" && (
            <div className="absolute right-8 bottom-16 z-30 w-[230px] rounded-2xl border border-border-strong bg-surface p-3 shadow-[var(--shadow-elevated)] space-y-2">
              <label className="block font-mono text-[10px] uppercase tracking-widest text-ink-muted">
                Add Tag
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  autoFocus
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  placeholder="e.g. work, urgent…"
                  className="min-w-0 flex-1 rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1.5 text-xs text-ink focus:border-today focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddTag}
                  className="rounded-lg bg-ink px-2.5 py-1.5 text-xs font-medium text-canvas cursor-pointer"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {["work", "personal", "urgent", "idea"].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      if (!tags.includes(preset)) {
                        setTags((prev) => [...prev, preset]);
                      }
                    }}
                    className="rounded-md bg-surface-muted px-2 py-0.5 text-[10.5px] text-ink-secondary hover:text-ink cursor-pointer"
                  >
                    #{preset}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Popover: More menu */}
          {openPopover === "more" && (
            <div className="absolute right-4 bottom-16 z-30 w-[180px] rounded-2xl border border-border-strong bg-surface p-1.5 shadow-[var(--shadow-elevated)]">
              <button
                type="button"
                onClick={() => {
                  onDuplicate(task);
                  onClose();
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                Duplicate
              </button>
              <button
                type="button"
                onClick={() => {
                  setDate("");
                  setListId(lists[0]?.id || "inbox");
                  setOpenPopover(null);
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink cursor-pointer"
              >
                <Inbox className="h-3.5 w-3.5" />
                Move to Someday
              </button>
              <div className="my-1 border-t border-border-subtle" />
              <button
                type="button"
                onClick={() => {
                  onDelete(task.id);
                  onClose();
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-red-500 hover:bg-red-500/10 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
