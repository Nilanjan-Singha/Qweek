import { getTodayKey } from "./dates";
import { BacklogList, CadenceData, Task, ThemeId, Workspace } from "./types";

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  desc: string;
  isDark: boolean;
  swatches: [string, string, string]; // [bg, ink, accent]
}

export const THEME_OPTIONS: ThemeMeta[] = [
  // Sleek Dark
  {
    id: "dark",
    name: "Pure Dark",
    desc: "Pitch black with crisp ruled lines",
    isDark: true,
    swatches: ["#000000", "#FFFFFF", "#3B82F6"],
  },
  {
    id: "obsidian",
    name: "Obsidian",
    desc: "Velvet graphite & violet accent",
    isDark: true,
    swatches: ["#121215", "#F4F4F5", "#A78BFA"],
  },
  {
    id: "midnight",
    name: "Midnight",
    desc: "Deep navy blue night canvas",
    isDark: true,
    swatches: ["#0B1120", "#E2E8F0", "#60A5FA"],
  },
  {
    id: "catppuccin",
    name: "Catppuccin",
    desc: "Soft Mocha slate & mauve glow",
    isDark: true,
    swatches: ["#1E1E2E", "#CDD6F4", "#CBA6F7"],
  },
  // Curated Soft Light
  {
    id: "light",
    name: "Pure White",
    desc: "Pure white with sharp black ink",
    isDark: false,
    swatches: ["#FFFFFF", "#000000", "#2563EB"],
  },
  {
    id: "periwinkle",
    name: "Periwinkle",
    desc: "Soft ice blue & deep teal",
    isDark: false,
    swatches: ["#DBE5FF", "#000000", "#0F5257"],
  },
  {
    id: "blush",
    name: "Blush",
    desc: "Soft pink & royal cobalt",
    isDark: false,
    swatches: ["#FFE0DF", "#000000", "#0A249E"],
  },
  {
    id: "sagepaper",
    name: "Sage Paper",
    desc: "Soft olive cream & bright red",
    isDark: false,
    swatches: ["#EEF0E3", "#000000", "#E61F1F"],
  },
  {
    id: "butter",
    name: "Butter",
    desc: "Soft yellow & pine teal",
    isDark: false,
    swatches: ["#FFF0C2", "#000000", "#0F6B60"],
  },
  {
    id: "sand",
    name: "Sand",
    desc: "Soft linen & espresso brown",
    isDark: false,
    swatches: ["#E8E3D5", "#000000", "#6B4C22"],
  },
];

export const DEFAULT_WORKSPACES: Workspace[] = [
  { id: "personal", name: "Personal", color: "#3B82F6" },
];

export const EDITORIAL_COLORS = [
  { name: "Terracotta", hex: "#C85A3A" },
  { name: "Sage", hex: "#547B63" },
  { name: "Cobalt", hex: "#3B6491" },
  { name: "Ochre", hex: "#C08A2E" },
  { name: "Plum", hex: "#7C4D72" },
  { name: "Slate", hex: "#5B6470" },
  { name: "Rose", hex: "#B55A6B" },
  { name: "Teal", hex: "#3A7E85" },
];

export const DEFAULT_LISTS: BacklogList[] = [
  { id: "inbox", workspaceId: "personal", name: "Inbox", color: "#C85A3A" },
  { id: "next-up", workspaceId: "personal", name: "Next Up", color: "#3B6491" },
  { id: "someday", workspaceId: "personal", name: "Someday", color: "#547B63" },
];

export function createEmptyData(): CadenceData {
  return {
    tasks: [],
    lists: DEFAULT_LISTS,
    settings: {
      theme: "dark",
      autoRollover: true,
      weekStartsOn: 1,
      showCompleted: true,
      notificationsEnabled: false,
      inboxCollapsed: false,
      snowEnabled: true,
      integrations: {
        googleCalendar: false,
        appleCalendar: false,
      },
    },
    profile: {
      name: "Qweek User",
      role: "Personal Workspace",
      bio: "",
      avatarColor: "#C8B6FF",
    },
    stickers: [],
    workspaces: DEFAULT_WORKSPACES,
    activeWorkspaceId: "personal",
  };
}

export function createSeedData(): CadenceData {
  const today = getTodayKey();
  const now = new Date().toISOString();

  const onboardingTasks: Task[] = [
    {
      id: "onboard-welcome",
      workspaceId: "personal",
      title: "Welcome to Qweek",
      notes:
        "Qweek combines a minimalist weekly task board with a full hourly calendar. Switch between Tasks and Calendar anytime using the round button at the bottom right.",
      kind: "task",
      date: today,
      color: "#3B82F6",
      done: false,
      subtasks: [],
      recurrence: "none",
      order: 0,
      createdAt: now,
    },
    {
      id: "onboard-create",
      workspaceId: "personal",
      title: "Create a task",
      notes:
        "Click any blank ruled line in Tasks mode and press Enter, or press N from anywhere. Right-click any item to duplicate, edit, or delete.",
      kind: "task",
      date: today,
      done: false,
      subtasks: [],
      recurrence: "none",
      order: 1,
      createdAt: now,
    },
    {
      id: "onboard-gcal",
      workspaceId: "personal",
      title: "Connect your Google Calendar",
      notes:
        "Open your Profile icon → Integrations → Connect to enable two-way event sync between Qweek and Google Calendar.",
      kind: "task",
      date: today,
      color: "#4285F4",
      done: false,
      subtasks: [],
      recurrence: "none",
      order: 2,
      createdAt: now,
    },
    {
      id: "onboard-theme",
      workspaceId: "personal",
      title: "Change the theme",
      notes:
        "Open your Profile icon → Appearance to choose from 10 pure dark and soft pastel themes.",
      kind: "task",
      date: today,
      color: "#A78BFA",
      done: false,
      subtasks: [],
      recurrence: "none",
      order: 3,
      createdAt: now,
    },
  ];

  return {
    ...createEmptyData(),
    tasks: onboardingTasks,
    lastRolloverDate: today,
  };
}
