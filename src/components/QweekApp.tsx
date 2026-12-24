"use client";

import React, { useEffect, useMemo, useState, useCallback, useRef } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Sun,
  Moon,
  X,
  CheckCircle2,
  Bell,
  ListTodo,
  Calendar,
  Timer,
  Sticker as StickerIcon,
  Menu,
  Printer,
  Keyboard,
} from "lucide-react";
import {
  AppSettings,
  QweekData,
  PlacedSticker,
  Task,
  UserProfile,
  Workspace,
} from "@/lib/types";
import {
  addDays,
  formatDateKey,
  formatMonthYear,
  getISOWeekNumber,
  getNextRecurrenceDate,
  getTodayKey,
  getWeekDates,
} from "@/lib/dates";
import {
  createSeedData,
  DEFAULT_WORKSPACES,
  EDITORIAL_COLORS,
  THEME_OPTIONS,
} from "@/lib/defaults";
import { exportTasksToIcs, parseIcsToTasks } from "@/lib/ics";
import { pullWorkspaceFromCloud, pushWorkspaceToCloud } from "@/lib/sync";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { TasksWeekView } from "./TasksWeekView";
import { CalendarDayView } from "./CalendarDayView";
import { CalendarWeekView } from "./CalendarWeekView";
import { MonthView } from "./MonthView";
import { DayFocusDrawer } from "./DayFocusDrawer";
import { TaskEditorModal } from "./TaskEditorModal";
import { SettingsModal } from "./SettingsModal";
import { formatDuration } from "@/lib/dates";
import { ContextMenu, ContextMenuState } from "./ContextMenu";
import { MonthYearPickerModal } from "./MonthYearPickerModal";
import { ShortcutsModal } from "./ShortcutsModal";
import { SnowOverlay } from "./SnowOverlay";
import { FocusTimerOverlay } from "./FocusTimerOverlay";
import { PrintModal } from "./PrintModal";
import { StickerLayer } from "./StickerLayer";
import { StickerPicker } from "./StickerPicker";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";

const STORAGE_KEY = "qweek-planner-v1";

type AppMode = "tasks" | "calendar";
type CalendarSubView = "day" | "week" | "month";

interface Toast {
  id: number;
  message: string;
}

export function QweekApp() {
  const [data, setData] = useState<QweekData | null>(null);
  const [mode, setMode] = useState<AppMode>("tasks");
  const [calendarSubView, setCalendarSubView] = useState<CalendarSubView>("week");
  const [anchorDate, setAnchorDate] = useState<Date | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [focusDateKey, setFocusDateKey] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [focusTimerOpen, setFocusTimerOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [stickerPickerOpen, setStickerPickerOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [deletedStack, setDeletedStack] = useState<Task[][]>([]);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [clipboardTask, setClipboardTask] = useState<Task | null>(null);
  const [ghostPos, setGhostPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [toast, setToast] = useState<Toast | null>(null);
  const [syncStatus, setSyncStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const dataRef = useRef<QweekData | null>(null);
  const hasHydratedRef = useRef(false);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const showToast = useCallback((message: string) => {
    setToast({ id: Date.now(), message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
  return () => clearTimeout(timer);
  }, [toast]);

  // Track cursor for Duplicate ghost paste shadow + Escape to cancel
  useEffect(() => {
    if (!clipboardTask) return;
    const onMove = (e: MouseEvent) => {
      setGhostPos({ x: e.clientX, y: e.clientY });
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setClipboardTask(null);
      }
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("keydown", onKey);
  return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("keydown", onKey);
    };
  }, [clipboardTask]);

  // Initial load + automatic roll-over
  useEffect(() => {
    let loaded: QweekData;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      loaded = raw ? (JSON.parse(raw) as QweekData) : createSeedData();
      if (!loaded.tasks || !loaded.lists || !loaded.settings) {
        loaded = createSeedData();
      }
    } catch {
      loaded = createSeedData();
    }

    // Pick up profile set from /login before first visit to /
    try {
      const pending = localStorage.getItem("qweek-pending-profile");
      if (pending) {
        loaded.profile = { ...(loaded.profile || {}), ...JSON.parse(pending) };
        localStorage.removeItem("qweek-pending-profile");
      }
    } catch {
      // Ignore storage errors
    }

    const today = getTodayKey();
    let rolledCount = 0;

    // Fallback gracefully if a previously saved theme was removed
    if (!THEME_OPTIONS.some((t) => t.id === loaded.settings.theme)) {
      loaded = {
        ...loaded,
        settings: { ...loaded.settings, theme: "dark" },
      };
    }

    if (loaded.settings.autoRollover && loaded.lastRolloverDate !== today) {
      loaded = {
        ...loaded,
        lastRolloverDate: today,
        tasks: loaded.tasks.map((task) => {
          if (task.date && !task.done && task.date < today) {
            rolledCount += 1;
            return {
              ...task,
              rolledOverFrom: task.rolledOverFrom || task.date,
              date: today,
            };
          }
          return task;
        }),
      };
    }

    // Initialize empty stickers array if missing (clean start, no pre-scattered mock stickers)
    if (loaded.stickers === undefined) {
      loaded = {
        ...loaded,
        stickers: [],
      };
    }

    // Ensure at least the clean Personal workspace exists
    if (!loaded.workspaces || loaded.workspaces.length === 0) {
      loaded = {
        ...loaded,
        workspaces: DEFAULT_WORKSPACES,
        activeWorkspaceId: "personal",
        lists: loaded.lists.map((l) => ({
          ...l,
          workspaceId: l.workspaceId || "personal",
        })),
      };
    }

    // Handle OAuth integration callback query params
    let justConnectedGoogle = false;
    try {
      const params = new URLSearchParams(window.location.search);
      const status = params.get("integration");
      if (status) {
        if (status === "google_connected") {
          justConnectedGoogle = true;
          loaded = {
            ...loaded,
            settings: {
              ...loaded.settings,
              integrations: {
                googleCalendar: true,
                appleCalendar: loaded.settings.integrations?.appleCalendar ?? false,
              },
            },
          };
          showToast("Google Calendar connected!");
        } else if (status === "google_denied") {
          showToast("Google Calendar connection cancelled");
        } else if (status === "google_missing_env") {
          showToast("Add Google OAuth env vars to .env.local");
        } else if (status.startsWith("google_")) {
          showToast("Could not connect Google Calendar");
        }
        params.delete("integration");
        const cleanUrl = `${window.location.pathname}${
          params.toString() ? `?${params.toString()}` : ""
        }`;
        window.history.replaceState({}, "", cleanUrl);
      }
    } catch {
      // Ignore URL parse errors
    }

    setAnchorDate(new Date());
    setData(loaded);

    // If authenticated with Supabase, pull latest cloud workspace AND hydrate real user profile
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      supabase.auth.getUser().then(async ({ data: { user } }) => {
        if (!user) {
          hasHydratedRef.current = true;
          return;
        }

        const meta = user.user_metadata || {};
        const oauthName = user.email
          ? user.email.split("@")[0]
          : meta.full_name || meta.name || "Qweek User";
        const oauthAvatar = meta.avatar_url || meta.picture || undefined;
        const oauthEmail = user.email || "Signed in";

        const cloudData = await pullWorkspaceFromCloud();
        // Check actual integration token row so Connected state always reflects DB truth
        const { data: tokenRows } = await supabase
          .from("integration_tokens")
          .select("provider")
          .eq("user_id", user.id);
        const hasGoogleToken =
          justConnectedGoogle ||
          Boolean(tokenRows?.some((r) => r.provider === "google"));

        setData((prev) => {
          const base = cloudData || prev || loaded;
          const ensuredWorkspaces =
            base.workspaces && base.workspaces.length > 0
              ? base.workspaces
              : DEFAULT_WORKSPACES;
          const ensuredLists = base.lists.map((l) => ({
            ...l,
            workspaceId: l.workspaceId || "personal",
          }));
          return {
            ...base,
            workspaces: ensuredWorkspaces,
            activeWorkspaceId: base.activeWorkspaceId || "personal",
            lists: ensuredLists,
            settings: {
              ...base.settings,
              integrations: {
                googleCalendar:
                  hasGoogleToken ||
                  Boolean(base.settings.integrations?.googleCalendar),
                appleCalendar: Boolean(base.settings.integrations?.appleCalendar),
              },
            },
            profile: {
              ...(base.profile || {
                name: oauthName,
                role: oauthEmail,
                bio: "Calm weekly planning — zero subscriptions.",
                avatarColor: "#93C5FD",
              }),
              name: oauthName,
              role: oauthEmail,
              avatarUrl: oauthAvatar || base.profile?.avatarUrl,
              isSignedIn: true,
            },
          };
        });
        hasHydratedRef.current = true;
      });
    } else {
      hasHydratedRef.current = true;
    }

    if (rolledCount > 0) {
      showToast(
        `Rolled over ${rolledCount} unfinished ${rolledCount === 1 ? "task" : "tasks"} to Today`
      );
    }
  }, [showToast]);

  // Persist to localStorage + instant debounced auto-save to Supabase DB when signed in
  useEffect(() => {
    if (!data) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota errors
    }

    if (!hasHydratedRef.current || !data.profile?.isSignedIn) return;

    const syncTimer = setTimeout(async () => {
      setSyncStatus("saving");
      const result = await pushWorkspaceToCloud(data);
      if (result.ok) {
        setSyncStatus("saved");
        setTimeout(() => {
          setSyncStatus((curr) => (curr === "saved" ? "idle" : curr));
        }, 1800);
      } else {
        setSyncStatus("error");
      }
    }, 700);
    return () => clearTimeout(syncTimer);
  }, [data]);

  // Sync theme attribute & dark class on <html>
  useEffect(() => {
    if (!data) return;
    const root = document.documentElement;
    const themeMeta = THEME_OPTIONS.find((t) => t.id === data.settings.theme);
    root.setAttribute("data-theme", data.settings.theme);
    if (themeMeta ? themeMeta.isDark : data.settings.theme !== "light") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [data?.settings.theme]);

  // Live reminder checker (stable interval via ref so typing/editing never resets timer)
  useEffect(() => {
    const checkReminders = () => {
      const current = dataRef.current;
      if (!current) return;
      const now = new Date();
      const today = getTodayKey();
      const currentHHMM = `${String(now.getHours()).padStart(2, "0")}:${String(
        now.getMinutes()
      ).padStart(2, "0")}`;

      const due = current.tasks.filter(
        (t) =>
          !t.done &&
          t.date === today &&
          t.reminderTime === currentHHMM &&
          t.reminderFiredFor !== today
      );
      if (due.length === 0) return;

      due.forEach((task) => {
        showToast(`Reminder: ${task.title}`);
        if (
          current.settings.notificationsEnabled &&
          typeof window !== "undefined" &&
          "Notification" in window &&
          Notification.permission === "granted"
        ) {
          new Notification("Qweek Reminder", { body: task.title });
        }
      });

      const dueIds = new Set(due.map((t) => t.id));
      setData((prev) =>
        prev
          ? {
              ...prev,
              tasks: prev.tasks.map((t) =>
                dueIds.has(t.id) ? { ...t, reminderFiredFor: today } : t
              ),
            }
          : prev
      );
    };

    const interval = setInterval(checkReminders, 30000);
  return () => clearInterval(interval);
  }, [showToast]);

  const weekDates = useMemo(() => {
    if (!data || !anchorDate) return [];
    return getWeekDates(anchorDate, data.settings.weekStartsOn);
  }, [anchorDate, data]);

  const workspaces: Workspace[] = useMemo(
    () => (data?.workspaces && data.workspaces.length > 0 ? data.workspaces : DEFAULT_WORKSPACES),
    [data?.workspaces]
  );

  const activeWorkspaceId = data?.activeWorkspaceId || workspaces[0]?.id || "personal";

  const activeLists = useMemo(() => {
    if (!data) return [];
    const scoped = data.lists.filter(
      (l) => (l.workspaceId || "personal") === activeWorkspaceId
    );
    return scoped.length > 0 ? scoped : data.lists.slice(0, 3);
  }, [data, activeWorkspaceId]);

  const activeStickers = useMemo(() => {
    if (!data?.stickers) return [];
    return data.stickers.filter(
      (s) => (s.workspaceId || "personal") === activeWorkspaceId
    );
  }, [data?.stickers, activeWorkspaceId]);

  const filteredTasks = useMemo(() => {
    if (!data) return [];
    const scoped = data.tasks.filter(
      (t) => (t.workspaceId || "personal") === activeWorkspaceId
    );
    const q = searchQuery.trim().toLowerCase();
    if (!q) return scoped;
    return scoped.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        (t.notes && t.notes.toLowerCase().includes(q)) ||
        (t.tags && t.tags.some((tag) => tag.toLowerCase().includes(q.replace(/^#/, "")))) ||
        t.subtasks.some((s) => s.title.toLowerCase().includes(q))
    );
  }, [data, searchQuery, activeWorkspaceId]);

  const switchWorkspace = (workspaceId: string) => {
    setSelectedIds(new Set());
    setClipboardTask(null);
    setData((prev) => (prev ? { ...prev, activeWorkspaceId: workspaceId } : prev));
    const ws = workspaces.find((w) => w.id === workspaceId);
    if (ws) showToast(`Switched to ${ws.name}`);
  };

  const createWorkspace = (name: string) => {
    const id = `ws-${Date.now()}`;
    const color = EDITORIAL_COLORS[workspaces.length % EDITORIAL_COLORS.length].hex;
    setSelectedIds(new Set());
    setClipboardTask(null);
    setData((prev) => {
      if (!prev) return prev;
      const existing = prev.workspaces && prev.workspaces.length > 0
        ? prev.workspaces
        : DEFAULT_WORKSPACES;
      return {
        ...prev,
        workspaces: [...existing, { id, name, color }],
        activeWorkspaceId: id,
        lists: [
          ...prev.lists,
          { id: `${id}-backlog`, workspaceId: id, name: "Backlog", color },
          { id: `${id}-progress`, workspaceId: id, name: "In Progress", color: "#3B82F6" },
          { id: `${id}-done`, workspaceId: id, name: "Done", color: "#10B981" },
        ],
      };
    });
    showToast(`Created workspace "${name}"`);
  };

  const deleteWorkspace = (workspaceId: string) => {
    setData((prev) => {
      if (!prev) return prev;
      const existing = prev.workspaces || DEFAULT_WORKSPACES;
      if (existing.length <= 1) return prev;
      const remaining = existing.filter((w) => w.id !== workspaceId);
      const nextActive =
        prev.activeWorkspaceId === workspaceId
          ? remaining[0].id
          : prev.activeWorkspaceId;
      return {
        ...prev,
        workspaces: remaining,
        activeWorkspaceId: nextActive,
        tasks: prev.tasks.filter((t) => (t.workspaceId || "personal") !== workspaceId),
        lists: prev.lists.filter((l) => (l.workspaceId || "personal") !== workspaceId),
        stickers: (prev.stickers || []).filter(
          (s) => (s.workspaceId || "personal") !== workspaceId
        ),
      };
    });
    showToast("Workspace deleted");
  };

  const updateSettings = (patch: Partial<AppSettings>) => {
    setData((prev) =>
      prev ? { ...prev, settings: { ...prev.settings, ...patch } } : prev
    );
  };

  const DEFAULT_PROFILE: UserProfile = {
    name: "Qweek User",
    role: "Personal Workspace",
    bio: "Calm weekly planning — zero subscriptions.",
    avatarColor: "#C8B6FF",
  };

  const activeProfile: UserProfile = data?.profile || DEFAULT_PROFILE;

  const updateProfile = (patch: Partial<UserProfile>) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            profile: { ...(prev.profile || DEFAULT_PROFILE), ...patch },
          }
        : prev
    );
  };

  const addSticker = (stickerId: string) => {
    setData((prev) => {
      if (!prev) return prev;
      const count = (prev.stickers || []).length;
      const scrollY = typeof window !== "undefined" ? window.scrollY : 0;
      const newSticker: PlacedSticker = {
        id: `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        workspaceId: activeWorkspaceId,
        stickerId,
        xPct: 28 + ((count * 9) % 44),
        yPx: scrollY + 200 + ((count * 42) % 240),
        size: 52,
        rotate: ((count * 13) % 25) - 12,
      };
      return {
        ...prev,
        stickers: [...(prev.stickers || []), newSticker],
      };
    });
    showToast("Sticker added — drag it anywhere!");
  };

  const scatterRandomStickers = async () => {
    try {
      const { trazoCatalog } = await import("trazo-stickers");
      const vh = typeof window !== "undefined" ? window.innerHeight : 820;
      const pool = [...trazoCatalog];
      const picks: PlacedSticker[] = [];
      const count = 6;

      for (let i = 0; i < count && pool.length > 0; i++) {
        const idx = Math.floor(Math.random() * pool.length);
        const [def] = pool.splice(idx, 1);
        picks.push({
          id: `stk-rand-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
          workspaceId: activeWorkspaceId,
          stickerId: def.id,
          xPct: 6 + Math.random() * 88,
          yPx: 95 + Math.random() * Math.max(300, vh - 180),
          size: 52,
          rotate: Math.round(Math.random() * 36 - 18),
        });
      }

      setData((prev) =>
        prev
          ? { ...prev, stickers: [...(prev.stickers || []), ...picks] }
          : prev
      );
      showToast(`Scattered ${picks.length} random stickers!`);
    } catch {
      showToast("Could not load stickers");
    }
  };

  const updateSticker = (id: string, patch: Partial<PlacedSticker>) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            stickers: (prev.stickers || []).map((s) =>
              s.id === id ? { ...s, ...patch } : s
            ),
          }
        : prev
    );
  };

  const deleteSticker = (id: string) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            stickers: (prev.stickers || []).filter((s) => s.id !== id),
          }
        : prev
    );
  };

  const clearStickers = () => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            stickers: (prev.stickers || []).filter(
              (s) => (s.workspaceId || "personal") !== activeWorkspaceId
            ),
          }
        : prev
    );
    showToast("Cleared stickers in this workspace");
  };

  const addTask = (
    title: string,
    date: string | null,
    listId?: string,
    startTime?: string
  ) => {
    setData((prev) => {
      if (!prev) return prev;
      const siblings = prev.tasks.filter((t) =>
        date ? t.date === date : t.date === null && t.listId === listId
      );
      const nextOrder =
        siblings.length > 0 ? Math.max(...siblings.map((s) => s.order)) + 1 : 0;
      const newTask: Task = {
        id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        workspaceId: activeWorkspaceId,
        title,
        date,
        listId: date ? undefined : listId || activeLists[0]?.id || prev.lists[0]?.id,
        startTime,
        durationMinutes: startTime ? 60 : undefined,
        done: false,
        subtasks: [],
        recurrence: "none",
        order: nextOrder,
        createdAt: new Date().toISOString(),
      };
      return { ...prev, tasks: [...prev.tasks, newTask] };
    });
  };

  const openNewTaskModal = (
    dateKey?: string,
    startTime?: string,
    kind: "task" | "event" = mode === "calendar" ? "event" : "task"
  ) => {
    const newTask: Task = {
      id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      workspaceId: activeWorkspaceId,
      title: "",
      kind,
      date: dateKey || getTodayKey(),
      startTime,
      durationMinutes: startTime ? 60 : undefined,
      color: startTime ? "#3B82F6" : undefined,
      done: false,
      subtasks: [],
      recurrence: "none",
      order: data ? data.tasks.length : 0,
      createdAt: new Date().toISOString(),
    };
    setEditingTask(newTask);
  };

  const toggleTask = (id: string) => {
    setData((prev) => {
      if (!prev) return prev;
      const target = prev.tasks.find((t) => t.id === id);
      if (!target) return prev;
      const markingDone = !target.done;
      const updatedTasks = prev.tasks.map((t) =>
        t.id === id ? { ...t, done: markingDone } : t
      );

      if (markingDone && target.recurrence !== "none" && target.date) {
        const nextDate = getNextRecurrenceDate(target.date, target.recurrence);
        const alreadyExists = updatedTasks.some(
          (t) =>
            t.date === nextDate &&
            t.title === target.title &&
            t.recurrence === target.recurrence
        );
        if (!alreadyExists) {
          updatedTasks.push({
            ...target,
            id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            date: nextDate,
            done: false,
            subtasks: target.subtasks.map((s) => ({ ...s, done: false })),
            rolledOverFrom: undefined,
            reminderFiredFor: undefined,
            createdAt: new Date().toISOString(),
          });
          showToast(`Scheduled next ${target.recurrence} occurrence`);
        }
      }
      return { ...prev, tasks: updatedTasks };
    });
  };

  const pushTaskToGoogle = useCallback(async (task: Task) => {
    const current = dataRef.current;
    if (
      !current?.settings.integrations?.googleCalendar ||
      !current?.profile?.isSignedIn ||
      !task.date
    ) {
      return;
    }
    // Only push calendar events OR tasks already linked to Google Calendar
    if (task.kind !== "event" && !task.id.startsWith("gcal-")) return;

    try {
      const res = await fetch("/api/integrations/google/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upsert",
          taskId: task.id,
          title: task.title,
          notes: task.notes,
          date: task.date,
          startTime: task.startTime,
          durationMinutes: task.durationMinutes,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      if (!res.ok) return;
      const result = (await res.json()) as { googleEventId?: string };
      if (result.googleEventId && !task.id.startsWith("gcal-")) {
        const nextId = `gcal-${result.googleEventId}`;
        setData((prev) =>
          prev
            ? {
                ...prev,
                tasks: prev.tasks.map((t) =>
                  t.id === task.id ? { ...t, id: nextId } : t
                ),
              }
            : prev
        );
      }
    } catch {
      // Ignore transient network errors
    }
  }, []);

  const deleteTaskFromGoogle = useCallback(async (taskId: string) => {
    const current = dataRef.current;
    if (
      !current?.settings.integrations?.googleCalendar ||
      !current?.profile?.isSignedIn ||
      !taskId.startsWith("gcal-")
    ) {
      return;
    }
    try {
      await fetch("/api/integrations/google/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", taskId }),
      });
    } catch {
      // Ignore transient network errors
    }
  }, []);

  const saveTask = (updated: Task) => {
    setData((prev) => {
      if (!prev) return prev;
      const existing = prev.tasks.find((t) => t.id === updated.id);
      const updatedTasks = existing
        ? prev.tasks.map((t) => (t.id === updated.id ? updated : t))
        : [...prev.tasks, updated];

      // Spawn next occurrence if a recurring task was just marked complete inside the modal
      const justCompleted =
        updated.done && (!existing || !existing.done);
      if (justCompleted && updated.recurrence !== "none" && updated.date) {
        const nextDate = getNextRecurrenceDate(updated.date, updated.recurrence);
        const alreadyExists = updatedTasks.some(
          (t) =>
            t.date === nextDate &&
            t.title === updated.title &&
            t.recurrence === updated.recurrence
        );
        if (!alreadyExists) {
          updatedTasks.push({
            ...updated,
            id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            date: nextDate,
            done: false,
            subtasks: updated.subtasks.map((s) => ({ ...s, done: false })),
            rolledOverFrom: undefined,
            reminderFiredFor: undefined,
            createdAt: new Date().toISOString(),
          });
          showToast(`Scheduled next ${updated.recurrence} occurrence`);
        }
      }

      return { ...prev, tasks: updatedTasks };
    });
    pushTaskToGoogle(updated);
  };

  const deleteTask = (id: string) => {
    deleteTaskFromGoogle(id);
    setData((prev) => {
      if (!prev) return prev;
      const target = prev.tasks.find((t) => t.id === id);
      if (target) {
        setDeletedStack((stack) => [...stack.slice(-19), [target]]);
      }
      return { ...prev, tasks: prev.tasks.filter((t) => t.id !== id) };
    });
    setSelectedIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    showToast("Task deleted · Ctrl+Z to undo");
  };

  const deleteSelectedTasks = () => {
    if (selectedIds.size === 0) return;
    const ids = new Set(selectedIds);
    ids.forEach((id) => deleteTaskFromGoogle(id));
    setData((prev) => {
      if (!prev) return prev;
      const removed = prev.tasks.filter((t) => ids.has(t.id));
      if (removed.length > 0) {
        setDeletedStack((stack) => [...stack.slice(-19), removed]);
      }
      return { ...prev, tasks: prev.tasks.filter((t) => !ids.has(t.id)) };
    });
    setSelectedIds(new Set());
    showToast(`Deleted ${ids.size} items · Ctrl+Z to undo`);
  };

  const undoDelete = () => {
    setDeletedStack((stack) => {
      if (stack.length === 0) return stack;
      const lastBatch = stack[stack.length - 1];
      setData((prev) => {
        if (!prev) return prev;
        const existingIds = new Set(prev.tasks.map((t) => t.id));
        const restored = lastBatch.filter((t) => !existingIds.has(t.id));
        return { ...prev, tasks: [...prev.tasks, ...restored] };
      });
      showToast(
        `Restored ${lastBatch.length} ${lastBatch.length === 1 ? "item" : "items"}`
      );
      return stack.slice(0, -1);
    });
  };

  const toggleSelectTask = (taskId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const handleNavigateTaskInModal = (dir: -1 | 1, currentDraft: Task | null) => {
    if (!data || !editingTask) return;
    if (currentDraft) saveTask(currentDraft);
    const ordered = filteredTasks;
    const idx = ordered.findIndex((t) => t.id === editingTask.id);
    if (idx === -1 || ordered.length <= 1) return;
    const nextIdx = (idx + dir + ordered.length) % ordered.length;
    setEditingTask(ordered[nextIdx]);
  };

  const duplicateTask = (task: Task) => {
    setData((prev) => {
      if (!prev) return prev;
      const copy: Task = {
        ...task,
        id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: `${task.title} (copy)`,
        done: false,
        order: task.order + 1,
        createdAt: new Date().toISOString(),
      };
      return { ...prev, tasks: [...prev.tasks, copy] };
    });
    showToast("Task duplicated");
  };

  const scheduleTime = (taskId: string, startTime: string | undefined) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === taskId
                ? {
                    ...t,
                    startTime,
                    durationMinutes: startTime ? t.durationMinutes || 60 : undefined,
                  }
                : t
            ),
          }
        : prev
    );
  };

  const moveTaskToSlot = (
    taskId: string,
    dateKey: string,
    startTime: string | undefined,
    duplicate = false
  ) => {
    setData((prev) => {
      if (!prev) return prev;
      if (duplicate) {
        const source = prev.tasks.find((t) => t.id === taskId);
        if (!source) return prev;
        const copy: Task = {
          ...source,
          id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          date: dateKey,
          listId: undefined,
          startTime: startTime ?? source.startTime,
          durationMinutes:
            startTime !== undefined
              ? source.durationMinutes || 60
              : source.startTime
                ? source.durationMinutes || 60
                : undefined,
          done: false,
          rolledOverFrom: undefined,
          reminderFiredFor: undefined,
          createdAt: new Date().toISOString(),
        };
        showToast(`Copied "${source.title}" to ${dateKey}`);
        return { ...prev, tasks: [...prev.tasks, copy] };
      }

      return {
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                date: dateKey,
                listId: undefined,
                startTime,
                durationMinutes: startTime ? t.durationMinutes || 60 : undefined,
                rolledOverFrom: undefined,
              }
            : t
        ),
      };
    });
    if (!duplicate) {
      const target = dataRef.current?.tasks.find((t) => t.id === taskId);
      if (target) {
        pushTaskToGoogle({
          ...target,
          date: dateKey,
          startTime,
          durationMinutes: startTime ? target.durationMinutes || 60 : undefined,
        });
      }
    }
  };

  const resizeEvent = (taskId: string, durationMinutes: number) => {
    const nextDuration = Math.max(15, durationMinutes);
    const target = dataRef.current?.tasks.find((t) => t.id === taskId);
    setData((prev) =>
      prev
        ? {
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === taskId
                ? { ...t, durationMinutes: nextDuration }
                : t
            ),
          }
        : prev
    );
    if (target) {
      pushTaskToGoogle({ ...target, durationMinutes: nextDuration });
    }
  };

  const startDuplicatePaste = (task: Task) => {
    setClipboardTask(task);
    showToast("Click anywhere on a day or hour to paste · Esc to cancel");
  };

  const pasteClipboardTask = (
    date: string | null,
    listId?: string,
    startTime?: string
  ) => {
    if (!clipboardTask) return;
    const source = clipboardTask;
    setData((prev) => {
      if (!prev) return prev;
      const copy: Task = {
        ...source,
        id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        date,
        listId: date ? undefined : listId || prev.lists[0]?.id,
        startTime: date ? (startTime !== undefined ? startTime : source.startTime) : undefined,
        durationMinutes:
          date && (startTime !== undefined || source.startTime)
            ? source.durationMinutes || 60
            : undefined,
        done: false,
        subtasks: source.subtasks.map((s) => ({
          ...s,
          id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          done: false,
        })),
        rolledOverFrom: undefined,
        reminderFiredFor: undefined,
        createdAt: new Date().toISOString(),
      };
      return { ...prev, tasks: [...prev.tasks, copy] };
    });
    setClipboardTask(null);
    showToast(`Pasted "${source.title}"`);
  };

  const moveTaskToSomeday = (taskId: string) => {
    setData((prev) => {
      if (!prev) return prev;
      const fallbackListId = activeLists[0]?.id || prev.lists[0]?.id || "inbox";
      return {
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId
            ? {
                ...t,
                date: null,
                listId: fallbackListId,
                startTime: undefined,
                durationMinutes: undefined,
                rolledOverFrom: undefined,
              }
            : t
        ),
      };
    });
    showToast("Moved to Someday");
  };

  const handleTaskContextMenu = (e: React.MouseEvent, task: Task) => {
    setGhostPos({ x: e.clientX, y: e.clientY });
    setContextMenu({ task, x: e.clientX, y: e.clientY });
  };

  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    e.dataTransfer.setData("text/qweek-task-id", taskId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDropOnDay = (e: React.DragEvent, dateKey: string) => {
    const taskId = e.dataTransfer.getData("text/qweek-task-id");
    if (!taskId) return;
    setData((prev) =>
      prev
        ? {
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === taskId
                ? { ...t, date: dateKey, listId: undefined, rolledOverFrom: undefined }
                : t
            ),
          }
        : prev
    );
  };

  const handleDropOnList = (e: React.DragEvent, listId: string) => {
    const taskId = e.dataTransfer.getData("text/qweek-task-id");
    if (!taskId) return;
    setData((prev) =>
      prev
        ? {
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === taskId
                ? {
                    ...t,
                    date: null,
                    listId,
                    startTime: undefined,
                    rolledOverFrom: undefined,
                  }
                : t
            ),
          }
        : prev
    );
  };

  const handleAddList = (name: string) => {
    setData((prev) => {
      if (!prev) return prev;
      const color = EDITORIAL_COLORS[prev.lists.length % EDITORIAL_COLORS.length].hex;
      return {
        ...prev,
        lists: [
          ...prev.lists,
          { id: `list-${Date.now()}`, workspaceId: activeWorkspaceId, name, color },
        ],
      };
    });
  };

  const handleDeleteList = (listId: string) => {
    setData((prev) => {
      if (!prev) return prev;
      const wsLists = prev.lists.filter(
        (l) => (l.workspaceId || "personal") === activeWorkspaceId
      );
      if (wsLists.length <= 1) return prev;
      const remaining = prev.lists.filter((l) => l.id !== listId);
      const fallback = wsLists.find((l) => l.id !== listId);
      const fallbackId = fallback?.id || remaining[0].id;
      return {
        ...prev,
        lists: remaining,
        tasks: prev.tasks.map((t) =>
          t.date === null && t.listId === listId ? { ...t, listId: fallbackId } : t
        ),
      };
    });
    showToast("Someday column deleted");
  };

  const handleNavigate = (dir: -1 | 1) => {
    if (mode === "calendar" && calendarSubView === "month") {
      setAnchorDate((prev) => {
        const base = prev || new Date();
        return new Date(base.getFullYear(), base.getMonth() + dir, 1);
      });
    } else if (mode === "calendar" && calendarSubView === "day") {
      setAnchorDate((prev) => addDays(prev || new Date(), dir));
    } else {
      setAnchorDate((prev) => addDays(prev || new Date(), dir * 7));
    }
  };

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Allow Ctrl/Cmd+F (Search) and Ctrl/Cmd+P (Print) anywhere
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        setPrintOpen(true);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      // Undo delete (Ctrl/Cmd+Z) when not typing
      if (
        (e.ctrlKey || e.metaKey) &&
        !e.shiftKey &&
        e.key.toLowerCase() === "z" &&
        !isTyping
      ) {
        if (deletedStack.length > 0) {
          e.preventDefault();
          undoDelete();
        }
        return;
      }

      // Skip single-key shortcuts when typing or when a modal/drawer is open
      if (
        isTyping ||
        editingTask ||
        settingsOpen ||
        datePickerOpen ||
        shortcutsOpen ||
        focusTimerOpen ||
        printOpen ||
        focusDateKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey
      ) {
        return;
      }

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleNavigate(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleNavigate(1);
      } else if (e.key.toLowerCase() === "t") {
        e.preventDefault();
    setAnchorDate(new Date());
      } else if (e.key.toLowerCase() === "m") {
        e.preventDefault();
        if (mode === "calendar" && calendarSubView === "month") {
          setCalendarSubView("week");
        } else {
          setMode("calendar");
          setCalendarSubView("month");
        }
      } else if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        openNewTaskModal(
          getTodayKey(),
          mode === "calendar" ? "10:00" : undefined,
          mode === "calendar" ? "event" : "task"
        );
      } else if (e.key.toLowerCase() === "a") {
        e.preventDefault();
        setFocusDateKey(getTodayKey());
      } else if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen(true);
      } else if (e.key === "Escape") {
        if (selectedIds.size > 0) {
          setSelectedIds(new Set());
        } else if (searchOpen) {
          setSearchQuery("");
          setSearchOpen(false);
        }
      } else if (
        (e.key === "Backspace" || e.key === "Delete") &&
        selectedIds.size > 0
      ) {
        e.preventDefault();
        deleteSelectedTasks();
      }
    };

    window.addEventListener("keydown", onKeyDown);
  return () => window.removeEventListener("keydown", onKeyDown);
  });

  const triggerDownload = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    if (!data) return;
    triggerDownload(
      JSON.stringify(data, null, 2),
      `qweek-backup-${getTodayKey()}.json`,
      "application/json"
    );
    showToast("Exported JSON backup");
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as QweekData;
      if (!Array.isArray(parsed.tasks) || !Array.isArray(parsed.lists)) {
        showToast("Invalid JSON backup file");
        return;
      }
      setData(parsed);
      showToast(`Imported ${parsed.tasks.length} tasks`);
    } catch {
      showToast("Failed to read JSON file");
    }
  };

  const handleExportIcs = () => {
    if (!data) return;
    triggerDownload(
      exportTasksToIcs(data.tasks),
      `qweek-calendar-${getTodayKey()}.ics`,
      "text/calendar"
    );
    showToast("Exported .ics calendar");
  };

  const handleImportIcs = async (file: File) => {
    if (!data) return;
    try {
      const text = await file.text();
      const imported = parseIcsToTasks(text, data.tasks.length);
      if (imported.length === 0) {
        showToast("No events found in .ics file");
        return;
      }
      setData((prev) =>
        prev ? { ...prev, tasks: [...prev.tasks, ...imported] } : prev
      );
      showToast(`Imported ${imported.length} events from .ics`);
    } catch {
      showToast("Failed to parse .ics file");
    }
  };

  const handleResetData = async () => {
    const weekKeys = new Set(weekDates.map((d) => formatDateKey(d)));
    const shouldClear = (t: Task) =>
      (t.workspaceId || "personal") === activeWorkspaceId &&
      (t.date === null || weekKeys.has(t.date));

    const removedCount = (data?.tasks || []).filter(shouldClear).length;

    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        tasks: prev.tasks.filter((t) => !shouldClear(t)),
      };
    });
    setSelectedIds(new Set());
    setClipboardTask(null);
    setSettingsOpen(false);
    showToast(
      removedCount > 0
        ? `Cleared ${removedCount} ${removedCount === 1 ? "item" : "items"} (week & Someday)`
        : "This week and Someday are already clear"
    );
  };

  const handleSyncGoogle = useCallback(
    async (silent = false) => {
      try {
        const res = await fetch("/api/integrations/google/sync", {
          method: "POST",
        });
        const payload = await res.json();
        if (!res.ok) {
          if (!silent) {
            showToast(payload.error || payload.message || "Google sync failed");
          }
          return;
        }

        const rawEvents: Array<{
          id?: string;
          summary?: string;
          description?: string;
          status?: string;
          start?: { date?: string; dateTime?: string };
          end?: { date?: string; dateTime?: string };
        }> = Array.isArray(payload.events) ? payload.events : [];

        const mapped: Task[] = rawEvents
          .filter((ev) => ev.id && ev.status !== "cancelled" && (ev.start?.date || ev.start?.dateTime))
          .map((ev, idx) => {
            let dateKey = "";
            let startTime: string | undefined;
            let durationMinutes: number | undefined;

            if (ev.start?.dateTime) {
              const startDt = new Date(ev.start.dateTime);
              dateKey = formatDateKey(startDt);
              startTime = `${String(startDt.getHours()).padStart(2, "0")}:${String(
                startDt.getMinutes()
              ).padStart(2, "0")}`;
              if (ev.end?.dateTime) {
                const endDt = new Date(ev.end.dateTime);
                const diffMins = Math.round((endDt.getTime() - startDt.getTime()) / 60000);
                durationMinutes = diffMins > 0 ? diffMins : 60;
              } else {
                durationMinutes = 60;
              }
            } else if (ev.start?.date) {
              dateKey = ev.start.date;
            }

            return {
              id: `gcal-${ev.id}`,
              title: ev.summary || "(No title)",
              notes: ev.description || undefined,
              kind: "event",
              date: dateKey,
              startTime,
              durationMinutes,
              color: "#4285F4",
              done: false,
              subtasks: [],
              recurrence: "none",
              order: 100 + idx,
              createdAt: new Date().toISOString(),
            };
          });

        setData((prev) => {
          if (!prev) return prev;
          // Keep all local tasks/events + replace previous Google Calendar synced items cleanly
          const nonGoogle = prev.tasks.filter((t) => !t.id.startsWith("gcal-"));
          return {
            ...prev,
            tasks: [...nonGoogle, ...mapped],
          };
        });

        if (!silent) {
          showToast(
            mapped.length === 0
              ? "No upcoming Google Calendar events found"
              : `Synced ${mapped.length} Google Calendar ${mapped.length === 1 ? "event" : "events"}`
          );
        }
      } catch {
        if (!silent) {
          showToast("Could not reach Google sync endpoint");
        }
      }
    },
    [showToast]
  );

  // Auto-pull Google Calendar events in background once when connected
  useEffect(() => {
    if (data?.settings.integrations?.googleCalendar && data?.profile?.isSignedIn) {
      handleSyncGoogle(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.settings.integrations?.googleCalendar, data?.profile?.isSignedIn]);

  if (!data || !anchorDate) {
  return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <span className="font-mono text-xs uppercase tracking-widest text-ink-muted">
          Loading…
        </span>
      </div>
    );
  }

  const weekNum = getISOWeekNumber(weekDates[0] || anchorDate);
  const headerMonthLabel = formatMonthYear(
    mode === "calendar" && (calendarSubView === "month" || calendarSubView === "day")
      ? anchorDate
      : weekDates[2] || anchorDate
  );

  const snowEnabled = data.settings.snowEnabled ?? true;
  const isDecemberHeader = headerMonthLabel.startsWith("December");

  const handleSignOut = async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    setData((prev) =>
      prev
        ? {
            ...prev,
            profile: {
              ...(prev.profile || DEFAULT_PROFILE),
              name: "Qweek User",
              role: "Personal Workspace",
              avatarUrl: undefined,
              isSignedIn: false,
            },
          }
        : prev
    );
    setSettingsOpen(false);
    showToast("Signed out — switched to Guest mode");
  };

  return (
    <div className="relative min-h-screen bg-canvas text-ink">
      <SnowOverlay enabled={snowEnabled} />
      {mode === "tasks" && (
        <StickerLayer
          stickers={activeStickers}
          pinned={Boolean(data.settings.stickersPinned)}
          onUpdateSticker={updateSticker}
          onDeleteSticker={deleteSticker}
        />
      )}
      <div className="w-full px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-8">
        {/* Minimal Editorial Top Header · Mobile/Tab: < [Month W##] > [Menu] · Desktop: [Month W##] [Centered Workspace] [Icons] < > */}
        <header className="relative mb-5 sm:mb-8 flex items-center justify-between gap-2 sm:gap-4">
          {/* Mobile/Tab left < button */}
          <button
            type="button"
            onClick={() => handleNavigate(-1)}
            aria-label="Previous"
            className="flex lg:hidden h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-full bg-ink text-canvas hover:opacity-85 cursor-pointer transition-opacity"
          >
            <ChevronLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4 stroke-[2.5]" />
          </button>

          {/* Title (centered on mobile/tablet, left-aligned on desktop) */}
          <div className="flex flex-1 lg:flex-none items-baseline justify-center lg:justify-start gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDatePickerOpen(true)}
              title="Choose month & year"
              className="text-center lg:text-left cursor-pointer group flex items-baseline gap-1.5 min-w-0"
            >
              <h1 className="text-[20px] sm:text-[28px] lg:text-[34px] font-bold tracking-tight leading-none text-ink group-hover:opacity-80 transition-opacity truncate">
                {isDecemberHeader ? (
                  <>
                    <span className="relative inline-block">
                      <img
                        src="/santa-cap.png"
                        alt=""
                        aria-hidden="true"
                        className="pointer-events-none absolute -left-[8px] -top-[7px] h-[24px] sm:-left-[11px] sm:-top-[10px] sm:h-[34px] w-auto select-none drop-shadow-sm -rotate-[10deg]"
                      />
                      D
                    </span>
                    {headerMonthLabel.slice(1)}
                  </>
                ) : (
                  headerMonthLabel
                )}
              </h1>
            </button>
            {!(mode === "calendar" && calendarSubView === "month") && (
              <span className="text-[16px] sm:text-[24px] lg:text-[30px] font-semibold tracking-tight leading-none text-ink-muted select-none shrink-0">
                W{weekNum}
              </span>
            )}
          </div>

          {/* Centered minimal workspace switcher on desktop */}
          <div className="hidden lg:flex items-center justify-center absolute left-1/2 -translate-x-1/2">
            <WorkspaceSwitcher
              workspaces={workspaces}
              activeWorkspaceId={activeWorkspaceId}
              tasks={data.tasks}
              onSwitch={switchWorkspace}
              onCreate={createWorkspace}
              onDelete={deleteWorkspace}
            />
          </div>

          {/* Right Controls: Desktop Circular Icons (lg+) · Clean Nav + Menu on Mobile/Tablet */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {/* Desktop-only action buttons */}
            <div className="hidden lg:flex items-center gap-2.5">
            {/* Search */}
            {searchOpen ? (
              <div className="flex items-center gap-1.5 rounded-full border border-border-strong bg-surface-elevated px-2.5 sm:px-3 py-1 sm:py-1.5 w-[136px] sm:w-[190px]">
                <Search className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
                <input
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setSearchQuery("");
                      setSearchOpen(false);
                    }
                  }}
                  placeholder="Search…"
                  className="w-full bg-transparent text-xs text-ink placeholder:text-ink-muted focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSearchOpen(false);
                  }}
                  className="text-ink-muted hover:text-ink cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                title="Search tasks & events"
                className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-border-subtle bg-surface-elevated text-ink-secondary hover:text-ink hover:border-border-strong cursor-pointer transition-colors"
              >
                <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
            )}

            {/* Stickers Picker Toggle (Tasks mode only) */}
            {mode === "tasks" && (
              <button
                type="button"
                onClick={() => setStickerPickerOpen((v) => !v)}
                title="Add stickers"
                aria-label="Add stickers"
                className={`flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border cursor-pointer transition-colors ${
                  stickerPickerOpen
                    ? "border-today bg-accent-soft text-today"
                    : "border-border-subtle bg-surface-elevated text-ink-secondary hover:text-ink hover:border-border-strong"
                }`}
              >
                <StickerIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
            )}

            {/* Full-screen Focus Timer icon */}
            <button
              type="button"
              onClick={() => setFocusTimerOpen(true)}
              title="Open Focus Timer"
              aria-label="Open Focus Timer"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-border-subtle bg-surface-elevated text-ink-secondary hover:text-ink hover:border-border-strong cursor-pointer transition-colors"
            >
              <Timer className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>

            {/* Circular + Button */}
            <button
              type="button"
              onClick={() =>
                openNewTaskModal(
                  getTodayKey(),
                  mode === "calendar" ? "10:00" : undefined,
                  mode === "calendar" ? "event" : "task"
                )
              }
              title={mode === "calendar" ? "New timed event" : "New task"}
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-border-subtle bg-surface-elevated text-ink hover:border-border-strong cursor-pointer transition-colors"
            >
              <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={() => {
                const currentMeta = THEME_OPTIONS.find(
                  (t) => t.id === data.settings.theme
                );
                updateSettings({
                  theme: currentMeta?.isDark ? "light" : "dark",
                });
              }}
              title="Toggle light / dark (more themes in Profile → Appearance)"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-border-subtle bg-surface-elevated text-ink-secondary hover:text-ink hover:border-border-strong cursor-pointer transition-colors"
            >
              {THEME_OPTIONS.find((t) => t.id === data.settings.theme)?.isDark ? (
                <Sun className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              ) : (
                <Moon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              )}
            </button>

            {/* Profile + Settings button (Google avatar or dynamic initial & color) */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title={`${activeProfile.name || "Profile"} — Settings & Backup`}
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center overflow-hidden rounded-full text-xs sm:text-sm font-bold text-[#141414] ring-1 ring-white/10 hover:ring-2 hover:ring-ink/40 hover:scale-105 cursor-pointer transition-all"
              style={{ backgroundColor: activeProfile.avatarColor }}
            >
              {activeProfile.avatarUrl ? (
                <img
                  src={activeProfile.avatarUrl}
                  alt={activeProfile.name || "Profile"}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                (activeProfile.name.trim()[0] || "Q").toUpperCase()
              )}
            </button>
            </div>

            {/* Mobile/Tablet Hamburger Menu button (< lg) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="order-2 flex lg:hidden h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-border-subtle bg-surface-elevated text-ink hover:border-border-strong cursor-pointer transition-colors"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* High-contrast < > Navigation Circles (left < hidden on mobile since it's flanking the title) */}
            <div className="order-1 lg:order-none flex items-center gap-1 sm:gap-1.5 ml-0.5">
              <button
                type="button"
                onClick={() => handleNavigate(-1)}
                aria-label="Previous"
                className="hidden lg:flex h-9 w-9 items-center justify-center rounded-full bg-ink text-canvas hover:opacity-85 cursor-pointer transition-opacity"
              >
                <ChevronLeft className="h-4 w-4 stroke-[2.5]" />
              </button>
              <button
                type="button"
                onClick={() => handleNavigate(1)}
                aria-label="Next"
                className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-ink text-canvas hover:opacity-85 cursor-pointer transition-opacity"
              >
                <ChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 stroke-[2.5]" />
              </button>
            </div>
          </div>
        </header>

        {/* Main Active Mode View */}
        {mode === "tasks" ? (
          <TasksWeekView
            weekDates={weekDates}
            lists={activeLists}
            tasks={filteredTasks}
            showCompleted={data.settings.showCompleted}
            isPasteMode={Boolean(clipboardTask)}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelectTask}
            onAddTask={(title, date, listId) => addTask(title, date, listId)}
            onToggleTask={toggleTask}
            onEditTask={setEditingTask}
            onTaskContextMenu={handleTaskContextMenu}
            onPasteToDay={(dateKey) => pasteClipboardTask(dateKey)}
            onPasteToList={(listId) => pasteClipboardTask(null, listId)}
            onDragStart={handleDragStart}
            onDropOnDay={handleDropOnDay}
            onDropOnList={handleDropOnList}
            onAddList={handleAddList}
            onDeleteList={handleDeleteList}
          />
        ) : calendarSubView === "day" ? (
          <CalendarDayView
            date={anchorDate}
            weekDates={weekDates}
            tasks={filteredTasks}
            showCompleted={data.settings.showCompleted}
            isPasteMode={Boolean(clipboardTask)}
            selectedIds={selectedIds}
            onSelectDate={setAnchorDate}
            onToggleSelect={toggleSelectTask}
            onEditTask={setEditingTask}
            onTaskContextMenu={handleTaskContextMenu}
            onPasteToSlot={(dateKey, startTime) =>
              pasteClipboardTask(dateKey, undefined, startTime)
            }
            onCreateTimedEvent={(dateKey, startTime) =>
              openNewTaskModal(dateKey, startTime, "event")
            }
            onMoveTaskToSlot={moveTaskToSlot}
            onResizeEvent={resizeEvent}
            onDragStart={handleDragStart}
          />
        ) : calendarSubView === "week" ? (
          <CalendarWeekView
            weekDates={weekDates}
            tasks={filteredTasks}
            showCompleted={data.settings.showCompleted}
            isPasteMode={Boolean(clipboardTask)}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelectTask}
            onEditTask={setEditingTask}
            onTaskContextMenu={handleTaskContextMenu}
            onPasteToSlot={(dateKey, startTime) =>
              pasteClipboardTask(dateKey, undefined, startTime)
            }
            onCreateTimedEvent={(dateKey, startTime) =>
              openNewTaskModal(dateKey, startTime, "event")
            }
            onMoveTaskToSlot={moveTaskToSlot}
            onResizeEvent={resizeEvent}
            onDragStart={handleDragStart}
          />
        ) : (
          <MonthView
            anchorDate={anchorDate}
            weekStartsOn={data.settings.weekStartsOn}
            tasks={filteredTasks}
            showCompleted={data.settings.showCompleted}
            onEditTask={setEditingTask}
            onOpenFocus={setFocusDateKey}
            onDragStart={handleDragStart}
            onDropOnDay={handleDropOnDay}
          />
        )}
      </div>

      {/* Modals & Drawers */}
      <DayFocusDrawer
        dateKey={focusDateKey}
        tasks={filteredTasks}
        onClose={() => setFocusDateKey(null)}
        onChangeDate={setFocusDateKey}
        onAddTask={(title, dk, st) => addTask(title, dk, undefined, st)}
        onToggleTask={toggleTask}
        onEditTask={setEditingTask}
        onScheduleTime={scheduleTime}
      />

      <TaskEditorModal
        task={editingTask}
        lists={activeLists}
        onClose={() => setEditingTask(null)}
        onSave={saveTask}
        onDelete={deleteTask}
        onDuplicate={duplicateTask}
        onNavigateTask={handleNavigateTaskInModal}
      />

      <ShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      <FocusTimerOverlay
        open={focusTimerOpen}
        tasks={data.tasks}
        onClose={() => setFocusTimerOpen(false)}
        onToggleTask={toggleTask}
      />

      <PrintModal
        open={printOpen}
        initialView={
          mode === "tasks"
            ? "tasks"
            : calendarSubView === "month"
              ? "month"
              : "calendar"
        }
        anchorDate={anchorDate}
        weekStartsOn={data.settings.weekStartsOn}
        weekDates={weekDates}
        lists={activeLists}
        tasks={filteredTasks}
        onClose={() => setPrintOpen(false)}
      />

      <StickerPicker
        open={stickerPickerOpen}
        placedCount={activeStickers.length}
        pinned={Boolean(data.settings.stickersPinned)}
        onClose={() => setStickerPickerOpen(false)}
        onPick={addSticker}
        onScatterRandom={scatterRandomStickers}
        onTogglePin={() => {
          const next = !data.settings.stickersPinned;
          updateSettings({ stickersPinned: next });
          showToast(next ? "Stickers pinned in place" : "Stickers unpinned");
        }}
        onClearAll={clearStickers}
      />

      {/* Mobile / Tablet Menu Drawer (< lg) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[60] flex justify-end lg:hidden">
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
          />
          <div className="relative z-10 flex h-full w-[290px] max-w-[85vw] flex-col border-l border-border-subtle bg-surface-elevated p-5 shadow-[var(--shadow-elevated)] animate-pop">
            {/* Profile card at top */}
            <div className="mb-5 flex items-center justify-between border-b border-border-subtle pb-4">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setSettingsOpen(true);
                }}
                className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
              >
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-sm font-bold text-[#141414]"
                  style={{ backgroundColor: activeProfile.avatarColor }}
                >
                  {activeProfile.avatarUrl ? (
                    <img
                      src={activeProfile.avatarUrl}
                      alt={activeProfile.name || "Profile"}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    (activeProfile.name.trim()[0] || "Q").toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink">
                    {activeProfile.name || "Qweek User"}
                  </p>
                  <p className="truncate text-[11px] text-ink-muted">
                    {activeProfile.role || "Personal Workspace"}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Workspace Switcher on Mobile/Tablet */}
            <div className="mb-3.5">
              <WorkspaceSwitcher
                workspaces={workspaces}
                activeWorkspaceId={activeWorkspaceId}
                tasks={data.tasks}
                onSwitch={(id) => {
                  switchWorkspace(id);
                  setMobileMenuOpen(false);
                }}
                onCreate={(name) => {
                  createWorkspace(name);
                  setMobileMenuOpen(false);
                }}
                onDelete={deleteWorkspace}
                fullWidth
              />
            </div>

            {/* Inline Search */}
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3 py-2">
              <Search className="h-4 w-4 shrink-0 text-ink-muted" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tasks & events…"
                className="w-full bg-transparent text-xs text-ink placeholder:text-ink-muted focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="text-ink-muted hover:text-ink cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Menu actions */}
            <nav className="flex-1 space-y-1">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openNewTaskModal(
                    getTodayKey(),
                    mode === "calendar" ? "10:00" : undefined,
                    mode === "calendar" ? "event" : "task"
                  );
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer transition-colors"
              >
                <Plus className="h-4 w-4 text-today" />
                <span>{mode === "calendar" ? "New event" : "New task"}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setFocusTimerOpen(true);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink cursor-pointer transition-colors"
              >
                <Timer className="h-4 w-4" />
                <span>Focus Timer</span>
              </button>

              {mode === "tasks" && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setStickerPickerOpen(true);
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink cursor-pointer transition-colors"
                >
                  <StickerIcon className="h-4 w-4" />
                  <span>Stickers</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const currentMeta = THEME_OPTIONS.find(
                    (t) => t.id === data.settings.theme
                  );
                  updateSettings({
                    theme: currentMeta?.isDark ? "light" : "dark",
                  });
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink cursor-pointer transition-colors"
              >
                {THEME_OPTIONS.find((t) => t.id === data.settings.theme)?.isDark ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
                <span>
                  {THEME_OPTIONS.find((t) => t.id === data.settings.theme)?.isDark
                    ? "Switch to Light"
                    : "Switch to Dark"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setPrintOpen(true);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink cursor-pointer transition-colors"
              >
                <Printer className="h-4 w-4" />
                <span>Print Planner</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setShortcutsOpen(true);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink cursor-pointer transition-colors"
              >
                <Keyboard className="h-4 w-4" />
                <span>Shortcuts</span>
              </button>
            </nav>

            {/* Footer Profile & Settings trigger */}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setSettingsOpen(true);
              }}
              className="mt-4 flex w-full items-center justify-center rounded-xl bg-ink px-4 py-2.5 text-xs font-semibold text-canvas hover:opacity-90 cursor-pointer transition-opacity"
            >
              Profile & Settings
            </button>
          </div>
        </div>
      )}

      <MonthYearPickerModal
        open={datePickerOpen}
        anchorDate={anchorDate}
        onClose={() => setDatePickerOpen(false)}
        onSelect={(year, monthIndex) => {
          setAnchorDate(new Date(year, monthIndex, 1));
        }}
        onJumpToday={() => setAnchorDate(new Date())}
      />

      <SettingsModal
        open={settingsOpen}
        settings={data.settings}
        profile={activeProfile}
        tasks={data.tasks}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={updateSettings}
        onUpdateProfile={updateProfile}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
        onExportIcs={handleExportIcs}
        onImportIcs={handleImportIcs}
        onOpenPrint={() => setPrintOpen(true)}
        onSyncGoogle={() => handleSyncGoogle(false)}
        onSignOut={handleSignOut}
        onResetData={handleResetData}
      />

      {/* Subtle Cloud Auto-Save Status Pill */}
      {syncStatus !== "idle" && selectedIds.size === 0 && (
        <div className="fixed bottom-4 left-4 sm:bottom-6 sm:left-6 z-30 flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface-elevated/90 px-3 py-1 font-mono text-[10.5px] text-ink-muted shadow-[var(--shadow-card)] backdrop-blur-md">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              syncStatus === "saving"
                ? "bg-today animate-pulse"
                : syncStatus === "saved"
                  ? "bg-emerald-500"
                  : "bg-red-500"
            }`}
          />
          <span>
            {syncStatus === "saving"
              ? "Saving…"
              : syncStatus === "saved"
                ? "Saved"
                : "Sync error"}
          </span>
        </div>
      )}

      {/* Multi-select floating pill (Shift + Click) */}
      {selectedIds.size > 0 && (
        <div className="fixed bottom-6 left-6 z-40 flex items-center gap-3 rounded-full border border-border-strong bg-surface-elevated/95 px-4 py-2 text-xs font-medium text-ink shadow-[var(--shadow-elevated)] backdrop-blur-md animate-pop">
          <span className="font-mono text-today font-semibold">
            {selectedIds.size} selected
          </span>
          <button
            type="button"
            onClick={deleteSelectedTasks}
            className="text-red-500 hover:underline cursor-pointer"
          >
            Delete (⌫)
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds(new Set())}
            className="text-ink-muted hover:text-ink cursor-pointer"
          >
            Clear (Esc)
          </button>
        </div>
      )}

      {/* Floating Round Mode Toggle Icon at Bottom Right */}
      <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 flex items-center gap-2">
        {mode === "calendar" && (
          <div className="flex items-center rounded-full border border-border-strong bg-surface-elevated/95 p-1 shadow-[var(--shadow-elevated)] backdrop-blur-md">
            <button
              type="button"
              onClick={() => setCalendarSubView("day")}
              className={`rounded-full px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                calendarSubView === "day"
                  ? "bg-surface-muted text-ink"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Day
            </button>
            <button
              type="button"
              onClick={() => setCalendarSubView("week")}
              className={`rounded-full px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                calendarSubView === "week"
                  ? "bg-surface-muted text-ink"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Week
            </button>
            <button
              type="button"
              onClick={() => setCalendarSubView("month")}
              className={`rounded-full px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                calendarSubView === "month"
                  ? "bg-surface-muted text-ink"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              Month
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setMode((m) => (m === "tasks" ? "calendar" : "tasks"))}
          title={mode === "tasks" ? "Switch to Calendar mode" : "Switch to Tasks mode"}
          aria-label={mode === "tasks" ? "Switch to Calendar mode" : "Switch to Tasks mode"}
          className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-ink text-canvas shadow-[var(--shadow-elevated)] hover:scale-105 active:scale-95 transition-all cursor-pointer"
        >
          {mode === "tasks" ? (
            <Calendar className="h-5 w-5" />
          ) : (
            <ListTodo className="h-5 w-5" />
          )}
        </button>
      </div>

      <ContextMenu
        menu={contextMenu}
        isCalendarMode={mode === "calendar"}
        onClose={() => setContextMenu(null)}
        onDuplicate={startDuplicatePaste}
        onEdit={setEditingTask}
        onToggleDone={toggleTask}
        onMoveToSomeday={moveTaskToSomeday}
        onDelete={deleteTask}
      />

      {/* Floating Ghost Shadow Card following cursor during Duplicate Paste mode */}
      {clipboardTask && (
        <div
          style={{
            left: ghostPos.x + 14,
            top: ghostPos.y + 14,
            backgroundColor: clipboardTask.color
              ? `${clipboardTask.color}30`
              : "var(--surface-elevated)",
          }}
          className="pointer-events-none fixed z-[80] max-w-[240px] rounded-xl border border-dashed border-today px-3 py-2 shadow-[var(--shadow-elevated)] backdrop-blur-md opacity-85"
        >
          <p
            style={clipboardTask.textColor ? { color: clipboardTask.textColor } : undefined}
            className="truncate text-xs font-semibold text-ink"
          >
            {clipboardTask.title}
          </p>
          <p className="mt-0.5 font-mono text-[10px] text-ink-secondary">
            {clipboardTask.startTime
              ? `${formatDuration(clipboardTask.durationMinutes || 60)} · `
              : ""}
            Click to paste · Esc cancel
          </p>
        </div>
      )}

      {toast && (
        <div
          key={toast.id}
          className="fixed bottom-20 right-6 z-50 flex items-center gap-2 rounded-full border border-border-strong bg-surface-elevated px-4 py-2 text-xs font-medium text-ink shadow-[var(--shadow-elevated)] animate-pop"
        >
          {toast.message.startsWith("Reminder:") ? (
            <Bell className="h-3.5 w-3.5 text-today" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 text-today" />
          )}
          {toast.message}
        </div>
      )}
    </div>
  );
}
