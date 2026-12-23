export type RecurrenceType =
  | "none"
  | "daily"
  | "weekdays"
  | "weekly"
  | "monthly"
  | "yearly";

export type TaskPriority = "none" | "low" | "medium" | "high";

export interface Workspace {
  id: string;
  name: string;
  color: string;
}

export interface Subtask {
  id: string;
  workspaceId?: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  workspaceId?: string;
  title: string;
  notes?: string;
  /** YYYY-MM-DD for scheduled tasks, or null if residing in an inbox/backlog list */
  date: string | null;
  /** List ID when date is null */
  listId?: string;
  /** Optional item kind: pure calendar "event" vs checkable "task" (shared if timed) */
  kind?: "task" | "event";
  /** Optional HH:MM start time for Focus / hourly time-blocking */
  startTime?: string;
  /** Optional duration in minutes (default 60 when startTime is set) */
  durationMinutes?: number;
  /** Optional HH:MM reminder time on the task's date */
  reminderTime?: string;
  /** Date string (YYYY-MM-DD) for which reminder already fired */
  reminderFiredFor?: string;
  /** Custom hex color accent (e.g. #C85A3A) */
  color?: string;
  /** Optional custom hex color for the task title text */
  textColor?: string;
  priority?: TaskPriority;
  tags?: string[];
  done: boolean;
  subtasks: Subtask[];
  recurrence: RecurrenceType;
  /** Optional ISO date string when a rolled-over task originally belonged */
  rolledOverFrom?: string;
  order: number;
  createdAt: string;
}

export interface BacklogList {
  id: string;
  workspaceId?: string;
  name: string;
  color?: string;
}

export type ThemeId =
  | "dark"
  | "light"
  | "obsidian"
  | "midnight"
  | "catppuccin"
  | "periwinkle"
  | "blush"
  | "sagepaper"
  | "butter"
  | "sand";

export interface IntegrationSettings {
  googleCalendar: boolean;
  appleCalendar: boolean;
}

export interface AppSettings {
  theme: ThemeId;
  autoRollover: boolean;
  weekStartsOn: 1 | 0; // 1 = Monday, 0 = Sunday
  showCompleted: boolean;
  notificationsEnabled: boolean;
  inboxCollapsed: boolean;
  snowEnabled?: boolean;
  stickersPinned?: boolean;
  integrations?: IntegrationSettings;
}

export interface UserProfile {
  name: string;
  role?: string;
  bio?: string;
  avatarColor: string;
  avatarUrl?: string;
  isSignedIn?: boolean;
}

export interface PlacedSticker {
  id: string;
  workspaceId?: string;
  stickerId: string;
  /** Horizontal position in % of viewport width (0–100) */
  xPct: number;
  /** Vertical position in px from top of page */
  yPx: number;
  size: number;
  rotate: number;
}

export interface CadenceData {
  tasks: Task[];
  lists: BacklogList[];
  settings: AppSettings;
  profile?: UserProfile;
  stickers?: PlacedSticker[];
  workspaces?: Workspace[];
  activeWorkspaceId?: string;
  lastRolloverDate?: string;
}

export type ViewMode = "week" | "month";
