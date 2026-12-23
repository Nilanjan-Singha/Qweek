"use client";

import React, { useRef, useState } from "react";
import {
  X,
  User,
  Palette,
  Sliders,
  Database,
  Download,
  Upload,
  CalendarDays,
  CalendarPlus,
  RotateCcw,
  Sun,
  Moon,
  Bell,
  Check,
  Keyboard,
  Plug,
} from "lucide-react";
import { AppSettings, Task, UserProfile } from "@/lib/types";
import { THEME_OPTIONS } from "@/lib/defaults";
import { SHORTCUT_SECTIONS } from "./ShortcutsModal";

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  profile: UserProfile;
  tasks: Task[];
  onClose: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onExportIcs: () => void;
  onImportIcs: (file: File) => void;
  onOpenPrint: () => void;
  onSyncGoogle: () => Promise<void>;
  onSignOut: () => void;
  onResetData: () => void;
}

type SettingsTab =
  | "profile"
  | "appearance"
  | "workflow"
  | "hotkeys"
  | "integrations"
  | "data";

const AVATAR_SWATCHES = [
  "#C8B6FF",
  "#93C5FD",
  "#86EFAC",
  "#FDE047",
  "#FDBA74",
  "#FDA4AF",
  "#F0ABFC",
  "#5EEAD4",
];

export function SettingsModal({
  open,
  settings,
  profile,
  tasks,
  onClose,
  onUpdateSettings,
  onUpdateProfile,
  onExportJson,
  onImportJson,
  onExportIcs,
  onImportIcs,
  onOpenPrint,
  onSyncGoogle,
  onSignOut,
  onResetData,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");
  const [editingProfile, setEditingProfile] = useState(false);
  const [syncingGoogle, setSyncingGoogle] = useState(false);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const icsInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.done).length;
  const completionPct =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const timedEvents = tasks.filter((t) => Boolean(t.startTime) && !t.done).length;
  const backlogCount = tasks.filter((t) => t.date === null && !t.done).length;

  const initial = (profile.name.trim()[0] || "Q").toUpperCase();

  const handleNotificationToggle = async () => {
    if (
      !settings.notificationsEnabled &&
      typeof window !== "undefined" &&
      "Notification" in window
    ) {
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        onUpdateSettings({ notificationsEnabled: true });
      }
      return;
    }
    onUpdateSettings({ notificationsEnabled: !settings.notificationsEnabled });
  };

  const navItems: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: "profile", label: "Profile", icon: <User className="h-4 w-4" /> },
    { id: "appearance", label: "Appearance", icon: <Palette className="h-4 w-4" /> },
    { id: "workflow", label: "Workflow", icon: <Sliders className="h-4 w-4" /> },
    { id: "hotkeys", label: "Hotkeys", icon: <Keyboard className="h-4 w-4" /> },
    { id: "integrations", label: "Integrations", icon: <Plug className="h-4 w-4" /> },
    { id: "data", label: "Data & Backup", icon: <Database className="h-4 w-4" /> },
  ];

  const integrations = settings.integrations || {
    googleCalendar: false,
    appleCalendar: false,
  };

  const toggleIntegration = (key: keyof typeof integrations) => {
    onUpdateSettings({
      integrations: {
        ...integrations,
        [key]: !integrations[key],
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
      />

      {/* Wide Two-Column Modal */}
      <div className="relative z-10 flex h-[88vh] sm:h-[560px] max-h-[90vh] w-full max-w-[820px] flex-col sm:flex-row overflow-hidden rounded-[24px] sm:rounded-[28px] border border-border-subtle bg-surface-elevated shadow-[var(--shadow-elevated)]">
        {/* Left Navigation Rail */}
        <aside className="flex w-full sm:w-[224px] shrink-0 flex-col border-b sm:border-b-0 sm:border-r border-border-subtle bg-surface p-4">
          {/* Mini Profile Header */}
          <div className="mb-5 flex items-center gap-3 px-2 pt-1">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full text-base font-bold text-[#141414]"
              style={{ backgroundColor: profile.avatarColor }}
            >
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.name || "Profile"}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                initial
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">
                {profile.name || "Qweek User"}
              </p>
              <p className="truncate text-[11px] text-ink-muted">
                {profile.role || "Personal Workspace"}
              </p>
            </div>
          </div>

          <nav className="flex sm:flex-col gap-1 overflow-x-auto sm:overflow-visible pb-1 sm:pb-0">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? "bg-surface-muted text-ink"
                      : "text-ink-muted hover:bg-surface-muted/55 hover:text-ink"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-auto hidden sm:block pt-4 px-2 space-y-2">
            <a
              href="/login"
              className="flex w-full items-center justify-center rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-xs font-semibold text-ink hover:border-border-strong transition-colors"
            >
              {profile.isSignedIn ? "Switch account" : "Sign in"}
            </a>
            {profile.isSignedIn && (
              <button
                type="button"
                onClick={onSignOut}
                className="flex w-full items-center justify-center rounded-xl px-3 py-1.5 text-xs font-medium text-ink-muted hover:bg-red-500/10 hover:text-red-500 cursor-pointer transition-colors"
              >
                Sign out
              </button>
            )}
          </div>
        </aside>

        {/* Right Content Pane */}
        <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border-subtle px-6 py-4">
            <h2 className="text-base font-bold tracking-tight text-ink capitalize">
              {activeTab === "data" ? "Data & Backup" : activeTab}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {activeTab === "profile" && (
              <>
                {/* Avatar + Identity (Read-only until Edit is clicked) */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                  <div className="flex items-center gap-4 min-w-0">
                    <div
                      className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full text-3xl font-bold text-[#141414] shadow-sm"
                      style={{ backgroundColor: profile.avatarColor }}
                    >
                      {profile.avatarUrl ? (
                        <img
                          src={profile.avatarUrl}
                          alt={profile.name || "Profile"}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        initial
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-xl font-bold tracking-tight text-ink">
                        {profile.name || "Qweek User"}
                      </h3>
                      <p className="truncate text-sm text-ink-muted">
                        {profile.role || "Personal Workspace"}
                      </p>
                      {!editingProfile && profile.bio && (
                        <p className="mt-1 text-xs text-ink-secondary line-clamp-2">
                          {profile.bio}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setEditingProfile((v) => !v)}
                    className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                      editingProfile
                        ? "bg-ink text-canvas hover:opacity-90"
                        : "border border-border-strong bg-surface text-ink hover:bg-surface-muted"
                    }`}
                  >
                    {editingProfile ? "Done" : "Edit profile"}
                  </button>
                </div>

                {/* Editable Fields (only shown after clicking Edit profile) */}
                {editingProfile && (
                  <div className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-4 animate-pop">
                    <div>
                      <p className="mb-2 font-mono text-[10.5px] uppercase tracking-widest text-ink-muted">
                        Avatar Color
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {AVATAR_SWATCHES.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => onUpdateProfile({ avatarColor: hex })}
                            className="flex h-7 w-7 items-center justify-center rounded-full hover:scale-110 transition-transform cursor-pointer"
                            style={{ backgroundColor: hex }}
                          >
                            {profile.avatarColor.toLowerCase() === hex.toLowerCase() && (
                              <Check className="h-3.5 w-3.5 text-[#141414] stroke-[3]" />
                            )}
                          </button>
                        ))}
                        <label
                          title="Custom avatar color"
                          className="flex h-7 items-center rounded-full border border-dashed border-border-strong px-2.5 text-[10.5px] text-ink-muted hover:text-ink cursor-pointer"
                        >
                          Custom
                          <input
                            type="color"
                            value={profile.avatarColor}
                            onChange={(e) =>
                              onUpdateProfile({ avatarColor: e.target.value })
                            }
                            className="sr-only"
                          />
                        </label>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-widest text-ink-muted">
                          Display Name
                        </label>
                        <input
                          value={profile.name}
                          onChange={(e) => onUpdateProfile({ name: e.target.value })}
                          placeholder="Your name…"
                          className="w-full rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2 text-sm text-ink focus:border-today focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-widest text-ink-muted">
                          Workspace Label
                        </label>
                        <input
                          value={profile.role || ""}
                          onChange={(e) => onUpdateProfile({ role: e.target.value })}
                          placeholder="e.g. Personal, Studio…"
                          className="w-full rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2 text-sm text-ink focus:border-today focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1.5 block font-mono text-[10.5px] uppercase tracking-widest text-ink-muted">
                          Bio / Focus Motto
                        </label>
                        <input
                          value={profile.bio || ""}
                          onChange={(e) => onUpdateProfile({ bio: e.target.value })}
                          placeholder="Short note about your current focus…"
                          className="w-full rounded-xl border border-border-subtle bg-surface-elevated px-3.5 py-2 text-sm text-ink focus:border-today focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Local Stats Grid */}
                <div>
                  <p className="mb-2.5 font-mono text-[10.5px] uppercase tracking-widest text-ink-muted">
                    Workspace Stats
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-2xl border border-border-subtle bg-surface p-3.5">
                      <p className="font-mono text-2xl font-bold text-ink leading-none">
                        {totalTasks}
                      </p>
                      <p className="mt-1.5 text-[11px] text-ink-muted">Total tasks</p>
                    </div>
                    <div className="rounded-2xl border border-border-subtle bg-surface p-3.5">
                      <p className="font-mono text-2xl font-bold text-today leading-none">
                        {completionPct}%
                      </p>
                      <p className="mt-1.5 text-[11px] text-ink-muted">
                        Completed ({completedTasks})
                      </p>
                    </div>
                    <div className="rounded-2xl border border-border-subtle bg-surface p-3.5">
                      <p className="font-mono text-2xl font-bold text-ink leading-none">
                        {timedEvents}
                      </p>
                      <p className="mt-1.5 text-[11px] text-ink-muted">Timed events</p>
                    </div>
                    <div className="rounded-2xl border border-border-subtle bg-surface p-3.5">
                      <p className="font-mono text-2xl font-bold text-ink leading-none">
                        {backlogCount}
                      </p>
                      <p className="mt-1.5 text-[11px] text-ink-muted">In Someday</p>
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeTab === "appearance" && (
              <div className="space-y-5">
                <div className="flex items-center justify-between rounded-2xl border border-border-subtle bg-surface px-4 py-3.5">
                  <div>
                    <p className="text-sm font-medium text-ink">Theme</p>
                    <p className="text-[11.5px] text-ink-muted">
                      Choose from {THEME_OPTIONS.length} built-in color palettes
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-border-strong shrink-0"
                      style={{
                        backgroundColor:
                          THEME_OPTIONS.find((t) => t.id === settings.theme)?.swatches[2] ||
                          "var(--accent)",
                      }}
                    />
                    <select
                      value={settings.theme}
                      onChange={(e) =>
                        onUpdateSettings({
                          theme: e.target.value as AppSettings["theme"],
                        })
                      }
                      className="rounded-xl border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs font-medium text-ink focus:border-today focus:outline-none cursor-pointer"
                    >
                      <optgroup label="Dark Themes">
                        {THEME_OPTIONS.filter((t) => t.isDark).map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Light Themes">
                        {THEME_OPTIONS.filter((t) => !t.isDark).map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-2xl border border-border-subtle bg-surface px-4 py-3.5">
                  <div>
                    <p className="text-sm font-medium text-ink">Week starts on</p>
                    <p className="text-[11.5px] text-ink-muted">
                      Applies to both Tasks and Calendar views
                    </p>
                  </div>
                  <select
                    value={settings.weekStartsOn}
                    onChange={(e) =>
                      onUpdateSettings({
                        weekStartsOn: Number(e.target.value) as 0 | 1,
                      })
                    }
                    className="rounded-xl border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs font-medium text-ink focus:outline-none"
                  >
                    <option value={1}>Monday</option>
                    <option value={0}>Sunday</option>
                  </select>
                </div>

                <label className="flex items-center justify-between rounded-2xl border border-border-subtle bg-surface px-4 py-3.5 cursor-pointer">
                  <div>
                    <p className="text-sm font-medium text-ink">Show completed tasks</p>
                    <p className="text-[11.5px] text-ink-muted">
                      Keep checked-off items visible with strikethrough
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.showCompleted}
                    onChange={(e) =>
                      onUpdateSettings({ showCompleted: e.target.checked })
                    }
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-2xl border border-border-subtle bg-surface px-4 py-3.5 cursor-pointer">
                  <div>
                    <p className="text-sm font-medium text-ink">Snowfall effect</p>
                    <p className="text-[11.5px] text-ink-muted">
                      Gentle falling snow across the planner
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.snowEnabled ?? true}
                    onChange={(e) =>
                      onUpdateSettings({ snowEnabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                </label>
              </div>
            )}

            {activeTab === "workflow" && (
              <div className="space-y-4">
                <label className="flex items-center justify-between rounded-2xl border border-border-subtle bg-surface px-4 py-3.5 cursor-pointer">
                  <div>
                    <p className="text-sm font-medium text-ink">Auto roll-over</p>
                    <p className="text-[11.5px] text-ink-muted">
                      Automatically carry unfinished past tasks into Today
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.autoRollover}
                    onChange={(e) =>
                      onUpdateSettings({ autoRollover: e.target.checked })
                    }
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                </label>

                <div className="flex items-center justify-between rounded-2xl border border-border-subtle bg-surface px-4 py-3.5">
                  <div className="flex items-center gap-3">
                    <Bell className="h-4 w-4 text-ink-muted" />
                    <div>
                      <p className="text-sm font-medium text-ink">
                        Browser reminder alerts
                      </p>
                      <p className="text-[11.5px] text-ink-muted">
                        Fire desktop notifications when a reminder time arrives
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleNotificationToggle}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                      settings.notificationsEnabled
                        ? "bg-today text-white"
                        : "bg-surface-muted text-ink-secondary hover:text-ink"
                    }`}
                  >
                    {settings.notificationsEnabled ? "Enabled" : "Enable"}
                  </button>
                </div>
              </div>
            )}

            {activeTab === "hotkeys" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {SHORTCUT_SECTIONS.map((section) => (
                  <div
                    key={section.title}
                    className={
                      section.title === "Calendar & Global" ? "sm:row-span-2" : ""
                    }
                  >
                    <h3 className="mb-2.5 font-mono text-[10.5px] font-semibold uppercase tracking-widest text-ink-muted">
                      {section.title}
                    </h3>
                    <div className="space-y-1">
                      {section.items.map((item) => (
                        <div
                          key={item.label}
                          className="flex items-center justify-between gap-3 rounded-xl px-2.5 py-1.5 hover:bg-surface-muted/50 transition-colors"
                        >
                          <span className="text-[12.5px] text-ink-secondary">
                            {item.label}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {item.keys.map((k) => (
                              <kbd
                                key={k}
                                className="rounded-md border border-border-strong bg-surface px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-ink shadow-[0_1px_0_rgba(0,0,0,0.08)]"
                              >
                                {k}
                              </kbd>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === "integrations" && (
              <div className="space-y-3.5">
                <p className="text-xs text-ink-muted">
                  Connect external calendars for two-way event sync. OAuth credentials
                  can be linked once you connect a backend.
                </p>

                {/* Google Calendar */}
                <div className="flex items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-elevated border border-border-subtle">
                      <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        />
                      </svg>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-ink">
                          Google Calendar
                        </p>
                        {integrations.googleCalendar && (
                          <span className="rounded-full bg-accent-soft px-2 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-today">
                            Connected
                          </span>
                        )}
                      </div>
                      <p className="text-[11.5px] text-ink-muted truncate">
                        Two-way sync for events, meetings & schedules
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {integrations.googleCalendar && (
                      <button
                        type="button"
                        disabled={syncingGoogle}
                        onClick={async () => {
                          setSyncingGoogle(true);
                          try {
                            await onSyncGoogle();
                          } finally {
                            setSyncingGoogle(false);
                          }
                        }}
                        className="rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-xs font-semibold text-today hover:border-today cursor-pointer transition-colors disabled:opacity-60"
                      >
                        {syncingGoogle ? "Syncing…" : "Sync now"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (integrations.googleCalendar) {
                          toggleIntegration("googleCalendar");
                        } else {
                          window.location.href = "/api/integrations/google/start";
                        }
                      }}
                      className={`rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                        integrations.googleCalendar
                          ? "border border-border-strong bg-surface-elevated text-ink-secondary hover:text-ink"
                          : "bg-ink text-canvas hover:opacity-90"
                      }`}
                    >
                      {integrations.googleCalendar ? "Disconnect" : "Connect"}
                    </button>
                  </div>
                </div>

                {/* Apple Calendar (.ics) */}
                <div className="flex items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-ink-secondary">
                      <CalendarDays className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-ink">
                          Apple Calendar (.ics)
                        </p>
                        {integrations.appleCalendar && (
                          <span className="rounded-full bg-accent-soft px-2 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-today">
                            Enabled
                          </span>
                        )}
                      </div>
                      <p className="text-[11.5px] text-ink-muted truncate">
                        Import or export standard .ics feeds anytime
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("data")}
                    className="shrink-0 rounded-xl border border-border-strong bg-surface-elevated px-3.5 py-2 text-xs font-semibold text-ink-secondary hover:text-ink cursor-pointer transition-colors"
                  >
                    Manage .ics
                  </button>
                </div>
              </div>
            )}

            {activeTab === "data" && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={onExportJson}
                    className="flex items-center gap-3 rounded-2xl border border-border-subtle bg-surface p-4 text-left hover:border-border-strong cursor-pointer transition-colors"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-today">
                      <Download className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-ink">Export JSON</p>
                      <p className="text-[11px] text-ink-muted">Full backup of tasks & settings</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => jsonInputRef.current?.click()}
                    className="flex items-center gap-3 rounded-2xl border border-border-subtle bg-surface p-4 text-left hover:border-border-strong cursor-pointer transition-colors"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-muted text-ink-secondary">
                      <Upload className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-ink">Import JSON</p>
                      <p className="text-[11px] text-ink-muted">Restore from a previous backup</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={onExportIcs}
                    className="flex items-center gap-3 rounded-2xl border border-border-subtle bg-surface p-4 text-left hover:border-border-strong cursor-pointer transition-colors"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-today">
                      <CalendarDays className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-ink">Export .ics</p>
                      <p className="text-[11px] text-ink-muted">Open in Google, Apple, or Outlook</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => icsInputRef.current?.click()}
                    className="flex items-center gap-3 rounded-2xl border border-border-subtle bg-surface p-4 text-left hover:border-border-strong cursor-pointer transition-colors"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-muted text-ink-secondary">
                      <CalendarPlus className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-ink">Import .ics</p>
                      <p className="text-[11px] text-ink-muted">Pull external events right in</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPrint();
                    }}
                    className="sm:col-span-2 flex items-center justify-between rounded-2xl border border-border-subtle bg-surface p-4 text-left hover:border-border-strong cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-today">
                        <CalendarDays className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-ink">Print Planner</p>
                        <p className="text-[11px] text-ink-muted">
                          Open print preview with paper size, orientation & PDF export
                        </p>
                      </div>
                    </div>
                    <kbd className="rounded-md border border-border-strong bg-surface-elevated px-2 py-0.5 font-mono text-[10px] text-ink-muted">
                      Ctrl+P
                    </kbd>
                  </button>
                </div>

                <input
                  ref={jsonInputRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportJson(file);
                    e.target.value = "";
                  }}
                />
                <input
                  ref={icsInputRef}
                  type="file"
                  accept=".ics,text/calendar"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportIcs(file);
                    e.target.value = "";
                  }}
                />

                <div className="flex items-center justify-between rounded-2xl border border-red-500/20 bg-red-500/5 px-4 py-3.5">
                  <div>
                    <p className="text-sm font-semibold text-ink">Clear this week</p>
                    <p className="text-[11.5px] text-ink-muted">
                      Deletes all tasks, events, and Someday items in the current week of this workspace
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onResetData}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/25 cursor-pointer transition-colors"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Clear week
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
