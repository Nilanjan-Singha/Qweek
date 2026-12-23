"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  X,
  Play,
  Pause,
  RotateCcw,
  Check,
  Volume2,
  VolumeX,
  Minus,
  Plus,
} from "lucide-react";
import { Task } from "@/lib/types";
import { getTodayKey } from "@/lib/dates";

interface FocusTimerOverlayProps {
  open: boolean;
  tasks: Task[];
  onClose: () => void;
  onToggleTask: (taskId: string) => void;
}

const PRESETS = [
  { id: "focus25", label: "Focus", minutes: 25 },
  { id: "deep50", label: "Deep", minutes: 50 },
  { id: "break5", label: "Break", minutes: 5 },
  { id: "break15", label: "Long Break", minutes: 15 },
];

function playCompletionChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.95);
    });
  } catch {
    // Ignore restricted audio context errors
  }
}

function formatFinishTime(remainingSeconds: number): string {
  const end = new Date(Date.now() + remainingSeconds * 1000);
  return end.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function FocusTimerOverlay({
  open,
  tasks,
  onClose,
  onToggleTask,
}: FocusTimerOverlayProps) {
  const [totalSeconds, setTotalSeconds] = useState(25 * 60);
  const [remainingSeconds, setRemainingSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [activePreset, setActivePreset] = useState("focus25");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [selectedTaskId, setSelectedTaskId] = useState<string>("");
  const [customIntention, setCustomIntention] = useState("");
  const [completedBanner, setCompletedBanner] = useState(false);
  const [completedSessions, setCompletedSessions] = useState(0);

  const endTimeRef = useRef<number | null>(null);

  const todayKey = getTodayKey();
  const focusableTasks = tasks.filter(
    (t) => t.kind !== "event" && !t.done && (t.date === todayKey || t.date === null)
  );
  const activeTask = tasks.find((t) => t.id === selectedTaskId);

  const selectPreset = useCallback((id: string, minutes: number) => {
    setRunning(false);
    endTimeRef.current = null;
    setActivePreset(id);
    setTotalSeconds(minutes * 60);
    setRemainingSeconds(minutes * 60);
    setCompletedBanner(false);
  }, []);

  const adjustMinutes = (delta: number) => {
    const nextTotal = Math.max(60, Math.min(180 * 60, totalSeconds + delta * 60));
    setRunning(false);
    endTimeRef.current = null;
    setActivePreset("custom");
    setTotalSeconds(nextTotal);
    setRemainingSeconds(nextTotal);
    setCompletedBanner(false);
  };

  const resetTimer = useCallback(() => {
    setRunning(false);
    endTimeRef.current = null;
    setRemainingSeconds(totalSeconds);
    setCompletedBanner(false);
  }, [totalSeconds]);

  const toggleRunning = useCallback(() => {
    setCompletedBanner(false);
    setRunning((prev) => {
      if (!prev) {
        const secs = remainingSeconds <= 0 ? totalSeconds : remainingSeconds;
        if (remainingSeconds <= 0) setRemainingSeconds(totalSeconds);
        endTimeRef.current = Date.now() + secs * 1000;
        return true;
      }
      endTimeRef.current = null;
      return false;
    });
  }, [remainingSeconds, totalSeconds]);

  useEffect(() => {
    if (!running) return;
    const interval = setInterval(() => {
      if (endTimeRef.current === null) return;
      const left = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
      setRemainingSeconds(left);
      if (left <= 0) {
        setRunning(false);
        endTimeRef.current = null;
        setCompletedBanner(true);
        setCompletedSessions((c) => c + 1);
        if (soundEnabled) playCompletionChime();
      }
    }, 250);
    return () => clearInterval(interval);
  }, [running, soundEnabled]);

  useEffect(() => {
    if (!open) return;
    const originalTitle = document.title;
    if (running) {
      const m = String(Math.floor(remainingSeconds / 60)).padStart(2, "0");
      const s = String(remainingSeconds % 60).padStart(2, "0");
      document.title = `${m}:${s} · Focus`;
    } else {
      document.title = originalTitle;
    }
    return () => {
      document.title = originalTitle;
    };
  }, [open, running, remainingSeconds]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT";

      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (isTyping) return;
      if (e.code === "Space") {
        e.preventDefault();
        toggleRunning();
      } else if (e.key.toLowerCase() === "r") {
        e.preventDefault();
        resetTimer();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, toggleRunning, resetTimer]);

  if (!open) return null;

  const mins = String(Math.floor(remainingSeconds / 60)).padStart(2, "0");
  const secs = String(remainingSeconds % 60).padStart(2, "0");
  const progress =
    totalSeconds > 0 ? Math.min(1, Math.max(0, 1 - remainingSeconds / totalSeconds)) : 0;

  return (
    <div className="fixed inset-0 z-[55] flex flex-col overflow-hidden bg-canvas animate-pop">
      {/* Ambient Radial Aura (subtle, breathes when running) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 top-1/2 h-[640px] w-[640px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[140px] transition-opacity duration-1000 ${
          running ? "opacity-[0.18]" : "opacity-[0.07]"
        }`}
        style={{ backgroundColor: "var(--today)" }}
      />

      {/* Minimal Top Chrome */}
      <header className="relative z-10 flex items-center justify-between px-6 sm:px-10 pt-6 pb-4">
        <div className="flex items-center gap-3">
          {/* Session dots */}
          <div className="flex items-center gap-1.5" title={`${completedSessions} sessions completed`}>
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className={`h-2 w-2 rounded-full transition-all duration-300 ${
                  i < completedSessions
                    ? "bg-today scale-110"
                    : "bg-border-strong"
                }`}
              />
            ))}
          </div>
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-ink-muted">
            {completedBanner
              ? "Session complete"
              : running
                ? `Ends ${formatFinishTime(remainingSeconds)}`
                : "Deep focus"}
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          title="Exit Focus (Esc)"
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border-subtle bg-surface-elevated/80 px-3.5 text-xs font-medium text-ink-secondary backdrop-blur-md hover:border-border-strong hover:text-ink cursor-pointer transition-colors"
        >
          <span>Exit</span>
          <X className="h-3.5 w-3.5" />
        </button>
      </header>

      {/* Center Stage */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 pb-10">
        {/* Segmented Preset Bar */}
        <div className="mb-10 flex items-center gap-1 rounded-full border border-border-subtle bg-surface-elevated/80 p-1 backdrop-blur-md shadow-[var(--shadow-card)]">
          {PRESETS.map((p) => {
            const active = activePreset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => selectPreset(p.id, p.minutes)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-200 cursor-pointer ${
                  active
                    ? "bg-ink text-canvas shadow-sm"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        {/* Sculptural Oversized Monospace Clock */}
        <div className="flex items-center justify-center select-none">
          <span className="font-mono text-[68px] sm:text-[132px] md:text-[156px] font-bold tracking-[-0.05em] leading-none text-ink tabular-nums">
            {mins}
          </span>
          <span
            className={`mx-1 sm:mx-2 font-mono text-[56px] sm:text-[112px] md:text-[132px] font-light leading-none text-today transition-opacity duration-500 ${
              running ? "animate-pulse" : "opacity-55"
            }`}
          >
            :
          </span>
          <span className="font-mono text-[68px] sm:text-[132px] md:text-[156px] font-bold tracking-[-0.05em] leading-none text-ink tabular-nums">
            {secs}
          </span>
        </div>

        {/* Razor-thin Progress Track with glowing lead indicator */}
        <div className="relative mt-8 h-[3px] w-full max-w-[380px] sm:max-w-[440px] rounded-full bg-border-subtle">
          <div
            className="h-full rounded-full bg-today transition-[width] duration-300 ease-linear"
            style={{ width: `${progress * 100}%` }}
          />
          {progress > 0 && progress < 1 && (
            <span
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-2.5 w-2.5 rounded-full bg-today shadow-[0_0_12px_var(--today)] transition-[left] duration-300 ease-linear"
              style={{ left: `${progress * 100}%` }}
            />
          )}
        </div>

        {/* Active Task / Focus Intention */}
        <div className="mt-9 w-full max-w-[420px] flex flex-col items-center gap-2.5">
          <div className="flex w-full items-center justify-center gap-2">
            {activeTask ? (
              <div className="flex max-w-full items-center gap-2.5 rounded-full border border-border-subtle bg-surface-elevated/90 pl-3 pr-2 py-1.5 backdrop-blur-md shadow-[var(--shadow-card)]">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: activeTask.color || "var(--today)" }}
                />
                <span className="truncate text-sm font-medium text-ink max-w-[260px]">
                  {activeTask.title}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onToggleTask(activeTask.id);
                    setSelectedTaskId("");
                  }}
                  title="Mark complete"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-today text-white hover:brightness-110 cursor-pointer transition-all"
                >
                  <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTaskId("")}
                  title="Detach task"
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-ink-muted hover:text-ink cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <select
                value={selectedTaskId}
                onChange={(e) => setSelectedTaskId(e.target.value)}
                className="w-full max-w-[300px] rounded-full border border-border-subtle bg-surface-elevated/70 px-4 py-2 text-center text-xs font-medium text-ink-secondary backdrop-blur-md hover:border-border-strong focus:border-today focus:text-ink focus:outline-none cursor-pointer truncate transition-colors"
              >
                <option value="">Link a task from Today or Someday…</option>
                {focusableTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            )}
          </div>

          {!activeTask && (
            <input
              value={customIntention}
              onChange={(e) => setCustomIntention(e.target.value)}
              placeholder="What are you focusing on?"
              className="w-full bg-transparent text-center text-[15px] font-medium text-ink-secondary placeholder:text-ink-muted/60 focus:outline-none"
            />
          )}
        </div>

        {/* Floating Luxury Control Dock */}
        <div className="mt-10 flex items-center gap-2 rounded-full border border-border-subtle bg-surface-elevated/85 p-2 shadow-[var(--shadow-elevated)] backdrop-blur-md">
          <button
            type="button"
            onClick={() => adjustMinutes(-5)}
            title="Subtract 5 min"
            className="flex h-10 w-10 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer transition-colors"
          >
            <Minus className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={resetTimer}
            title="Reset (R)"
            className="flex h-10 w-10 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleRunning}
            className="mx-1 inline-flex h-12 min-w-[144px] items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-canvas hover:opacity-90 active:scale-[0.97] cursor-pointer transition-all"
          >
            {running ? (
              <>
                <Pause className="h-4 w-4 fill-current" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current ml-0.5" />
                <span>{remainingSeconds === 0 ? "Restart" : "Start"}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            title={soundEnabled ? "Mute chime" : "Unmute chime"}
            className="flex h-10 w-10 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer transition-colors"
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => adjustMinutes(5)}
            title="Add 5 min"
            className="flex h-10 w-10 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer transition-colors"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {/* Ultra-quiet shortcut hint */}
        <div className="mt-6 flex items-center gap-4 font-mono text-[10.5px] text-ink-muted/80">
          <span>
            <kbd className="text-ink-secondary">Space</kbd> toggle
          </span>
          <span>
            <kbd className="text-ink-secondary">R</kbd> reset
          </span>
          <span>
            <kbd className="text-ink-secondary">Esc</kbd> exit
          </span>
        </div>
      </main>
    </div>
  );
}
