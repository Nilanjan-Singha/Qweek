"use client";

import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

interface MonthYearPickerModalProps {
  open: boolean;
  anchorDate: Date;
  onClose: () => void;
  onSelect: (year: number, monthIndex: number) => void;
  onJumpToday: () => void;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function MonthYearPickerModal({
  open,
  anchorDate,
  onClose,
  onSelect,
  onJumpToday,
}: MonthYearPickerModalProps) {
  const [year, setYear] = useState(anchorDate.getFullYear());

  useEffect(() => {
    if (open) {
      setYear(anchorDate.getFullYear());
    }
  }, [open, anchorDate]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  const selectedYear = anchorDate.getFullYear();
  const selectedMonth = anchorDate.getMonth();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/55 backdrop-blur-[2px]"
      />

      <div className="relative z-10 w-full max-w-[380px] rounded-[24px] sm:rounded-[28px] border border-border-subtle bg-surface-elevated p-4 sm:p-5 shadow-[var(--shadow-elevated)] animate-pop">
        {/* Year Selector Header */}
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setYear((y) => y - 1)}
              aria-label="Previous year"
              className="flex h-8 w-8 items-center justify-center rounded-full text-ink-secondary hover:bg-surface-muted hover:text-ink cursor-pointer transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[68px] text-center font-mono text-xl font-bold tracking-tight text-ink">
              {year}
            </span>
            <button
              type="button"
              onClick={() => setYear((y) => y + 1)}
              aria-label="Next year"
              className="flex h-8 w-8 items-center justify-center rounded-full text-ink-secondary hover:bg-surface-muted hover:text-ink cursor-pointer transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 12-Month Grid */}
        <div className="grid grid-cols-3 gap-2">
          {MONTHS.map((name, idx) => {
            const isSelected = year === selectedYear && idx === selectedMonth;
            const isCurrent = year === currentYear && idx === currentMonth;

            return (
              <button
                key={name}
                type="button"
                onClick={() => {
                  onSelect(year, idx);
                  onClose();
                }}
                className={`relative rounded-xl px-2 py-2.5 text-[13px] font-semibold transition-all cursor-pointer ${
                  isSelected
                    ? "bg-ink text-canvas"
                    : isCurrent
                      ? "bg-accent-soft text-today hover:brightness-110"
                      : "bg-surface text-ink-secondary border border-border-subtle hover:border-border-strong hover:text-ink"
                }`}
              >
                {name.slice(0, 3)}
                {isCurrent && !isSelected && (
                  <span className="absolute bottom-1 left-1/2 -translate-x-1/2 h-1 w-1 rounded-full bg-today" />
                )}
              </button>
            );
          })}
        </div>

        {/* Footer quick action */}
        <div className="mt-4 flex items-center justify-between pt-3 border-t border-border-subtle">
          <div className="flex items-center gap-1.5">
            {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setYear(y)}
                className={`rounded-lg px-2 py-1 font-mono text-[11px] font-medium cursor-pointer transition-colors ${
                  year === y
                    ? "bg-surface-muted text-ink"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {y}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              onJumpToday();
              onClose();
            }}
            className="rounded-xl bg-accent-soft px-3 py-1.5 text-xs font-semibold text-today hover:brightness-110 cursor-pointer transition-all"
          >
            Jump to Today
          </button>
        </div>
      </div>
    </div>
  );
}
