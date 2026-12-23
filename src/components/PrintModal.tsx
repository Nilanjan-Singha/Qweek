"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { BacklogList, Task } from "@/lib/types";
import {
  formatDateKey,
  formatDuration,
  formatEndTime,
  formatMonthYear,
  formatShortDayMonth,
  formatTimeDisplay,
  getISOWeekNumber,
  getMonthGridDates,
  isSameMonth,
  timeToMinutes,
} from "@/lib/dates";

export type PrintViewMode = "tasks" | "calendar" | "month";

interface PrintModalProps {
  open: boolean;
  initialView: PrintViewMode;
  anchorDate: Date;
  weekStartsOn: 0 | 1;
  weekDates: Date[];
  lists: BacklogList[];
  tasks: Task[];
  onClose: () => void;
}

type PaperSize = "letter" | "a4" | "legal";
type Orientation = "landscape" | "portrait";
type Density = "compact" | "default" | "spacious";
type ScaleMode = "fit" | "100" | "90";

const CAL_START_HOUR = 6;
const CAL_END_HOUR = 22;
const CAL_HOURS = Array.from(
  { length: CAL_END_HOUR - CAL_START_HOUR + 1 },
  (_, i) => CAL_START_HOUR + i
);

export function PrintModal({
  open,
  initialView,
  anchorDate,
  weekStartsOn,
  weekDates,
  lists,
  tasks,
  onClose,
}: PrintModalProps) {
  const [printView, setPrintView] = useState<PrintViewMode>(initialView);
  const [paperSize, setPaperSize] = useState<PaperSize>("letter");
  const [orientation, setOrientation] = useState<Orientation>("landscape");
  const [density, setDensity] = useState<Density>("default");
  const [scale, setScale] = useState<ScaleMode>("fit");
  const [showSomeday, setShowSomeday] = useState(true);
  const [savingPdf, setSavingPdf] = useState(false);

  useEffect(() => {
    if (open) {
      setPrintView(initialView);
    }
  }, [open, initialView]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const monthLabel = formatMonthYear(
    printView === "month"
      ? anchorDate
      : weekDates[2] || weekDates[0] || anchorDate
  );
  const weekNum = getISOWeekNumber(weekDates[0] || anchorDate);
  const monToFri = weekDates.slice(0, 5);
  const sat = weekDates[5];
  const sun = weekDates[6];

  const rowHeightClass =
    density === "compact"
      ? "h-[22px] text-[10px]"
      : density === "spacious"
        ? "h-[34px] text-[12px]"
        : "h-[27px] text-[11px]";

  const dayLineCount = density === "compact" ? 11 : density === "spacious" ? 8 : 9;
  const weekendLineCount = density === "compact" ? 5 : density === "spacious" ? 3 : 4;
  const somedayLineCount = density === "compact" ? 6 : density === "spacious" ? 4 : 5;

  const calHourHeight = density === "compact" ? 20 : density === "spacious" ? 28 : 24;
  const calTotalHeight = CAL_HOURS.length * calHourHeight;

  const aspectRatioClass =
    orientation === "landscape"
      ? paperSize === "a4"
        ? "aspect-[297/210]"
        : paperSize === "legal"
          ? "aspect-[14/8.5]"
          : "aspect-[11/8.5]"
      : paperSize === "a4"
        ? "aspect-[210/297]"
        : paperSize === "legal"
          ? "aspect-[8.5/14]"
          : "aspect-[8.5/11]";

  const scaleStyle =
    scale === "90"
      ? { transform: "scale(0.9)", transformOrigin: "top center" }
      : undefined;

  const pageCssSize =
    paperSize === "a4" ? "A4" : paperSize === "legal" ? "legal" : "letter";

  const triggerPrint = () => {
    window.print();
  };

  const handleSavePdf = async () => {
    const sheet = document.getElementById("cadence-print-sheet");
    if (!sheet || savingPdf) return;
    setSavingPdf(true);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import("html2canvas-pro"),
        import("jspdf"),
      ]);

      const prevTransform = sheet.style.transform;
      sheet.style.transform = "none";

      const canvas = await html2canvas(sheet, {
        scale: 2.5,
        backgroundColor: "#ffffff",
        useCORS: true,
        logging: false,
      });

      sheet.style.transform = prevTransform;

      const imgData = canvas.toDataURL("image/png");
      const format =
        paperSize === "a4" ? "a4" : paperSize === "legal" ? "legal" : "letter";
      const pdf = new jsPDF({
        orientation,
        unit: "mm",
        format,
        compress: true,
      });

      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const imgAspect = canvas.width / canvas.height;
      const pageAspect = pageW / pageH;

      let drawW = pageW;
      let drawH = pageW / imgAspect;
      if (imgAspect < pageAspect) {
        drawH = pageH;
        drawW = pageH * imgAspect;
      }
      const offsetX = (pageW - drawW) / 2;
      const offsetY = (pageH - drawH) / 2;

      pdf.addImage(imgData, "PNG", offsetX, offsetY, drawW, drawH, undefined, "FAST");
      const year = (printView === "month" ? anchorDate : weekDates[2] || anchorDate).getFullYear();
      const tag =
        printView === "month"
          ? anchorDate.toLocaleDateString(undefined, { month: "short" })
          : `W${weekNum}`;
      pdf.save(`qweek-${printView}-${tag}-${year}.pdf`);
    } catch (err) {
      console.error("PDF export failed:", err);
      window.print();
    } finally {
      setSavingPdf(false);
    }
  };

  const renderTasksDayColumn = (date: Date, lines: number) => {
    const key = formatDateKey(date);
    const dayTasks = tasks
      .filter((t) => t.date === key)
      .sort((a, b) => Number(a.done) - Number(b.done) || a.order - b.order);
    const weekday = date.toLocaleDateString(undefined, { weekday: "short" });
    const blankLines = Math.max(0, lines - dayTasks.length);

    return (
      <div key={key} className="flex flex-col min-w-0">
        <div className="flex items-baseline justify-between border-b-[1.5px] border-black pb-1">
          <span className="text-[11px] font-bold tracking-tight text-black">
            {formatShortDayMonth(date)}
          </span>
          <span className="text-[10px] font-medium text-neutral-500">
            {weekday}
          </span>
        </div>
        <div className="flex flex-col">
          {dayTasks.slice(0, lines).map((task) => (
            <div
              key={task.id}
              className={`flex items-center border-b border-neutral-200 px-0.5 truncate ${rowHeightClass} ${
                task.done ? "line-through text-neutral-400" : "text-black"
              }`}
            >
              <span className="truncate">{task.title}</span>
            </div>
          ))}
          {Array.from({ length: blankLines }).map((_, i) => (
            <div
              key={i}
              className={`border-b border-neutral-200 ${rowHeightClass}`}
            />
          ))}
        </div>
      </div>
    );
  };

  const renderCalendarWeekSheet = () => (
    <div className="border border-neutral-200 rounded-md overflow-hidden">
      {/* All-day header row */}
      <div className="grid grid-cols-[44px_repeat(7,minmax(0,1fr))] border-b border-neutral-300 bg-neutral-50">
        <div className="border-r border-neutral-200 px-1 py-1.5 text-right font-mono text-[8px] uppercase text-neutral-500">
          All day
        </div>
        {weekDates.map((date) => {
          const key = formatDateKey(date);
          const weekday = date.toLocaleDateString(undefined, { weekday: "short" });
          const allDay = tasks.filter((t) => t.date === key && !t.startTime);
          return (
            <div
              key={key}
              className="border-r border-neutral-200 last:border-r-0 p-1 min-w-0"
            >
              <div className="flex items-baseline justify-between gap-1 pb-0.5 border-b border-black">
                <span className="text-[9.5px] font-bold text-black truncate">
                  {formatShortDayMonth(date)}
                </span>
                <span className="text-[8.5px] text-neutral-500">{weekday}</span>
              </div>
              <div className="mt-1 space-y-0.5 min-h-[12px]">
                {allDay.slice(0, 2).map((task) => (
                  <div
                    key={task.id}
                    className="rounded px-1 py-[1px] text-[8px] font-medium truncate"
                    style={{
                      backgroundColor: task.color ? `${task.color}28` : "#e5e7eb",
                      color: task.textColor || "#000000",
                    }}
                  >
                    {task.title}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Hourly grid */}
      <div className="relative grid grid-cols-[44px_repeat(7,minmax(0,1fr))]">
        {/* Hour gutter */}
        <div
          className="relative border-r border-neutral-200 bg-neutral-50/50"
          style={{ height: calTotalHeight }}
        >
          {CAL_HOURS.map((hour, idx) => (
            <div
              key={hour}
              style={{ top: idx === 0 ? 2 : idx * calHourHeight - 4 }}
              className="absolute right-1 font-mono text-[7.5px] text-neutral-500"
            >
              {formatTimeDisplay(`${String(hour).padStart(2, "0")}:00`)}
            </div>
          ))}
        </div>

        {/* 7 day columns */}
        {weekDates.map((date) => {
          const key = formatDateKey(date);
          const timed = tasks.filter((t) => t.date === key && Boolean(t.startTime));
          return (
            <div
              key={key}
              className="relative border-r border-neutral-200 last:border-r-0"
              style={{ height: calTotalHeight }}
            >
              {CAL_HOURS.map((hour, idx) => (
                <div
                  key={hour}
                  style={{ top: idx * calHourHeight, height: calHourHeight }}
                  className="absolute left-0 right-0 border-b border-neutral-150 border-neutral-200/70"
                />
              ))}
              {timed.map((task) => {
                if (!task.startTime) return null;
                const startMins = timeToMinutes(task.startTime);
                const duration = Math.max(15, task.durationMinutes || 60);
                const top =
                  ((startMins - CAL_START_HOUR * 60) / 60) * calHourHeight;
                const height = Math.max(
                  14,
                  (duration / 60) * calHourHeight - 1
                );
                const endTime = formatEndTime(task.startTime, duration);
                return (
                  <div
                    key={task.id}
                    style={{
                      top: Math.max(0, top),
                      height,
                      backgroundColor: task.color ? `${task.color}30` : "#dbeafe",
                    }}
                    className="absolute left-[2px] right-[2px] overflow-hidden rounded-[3px] px-1 py-[1px]"
                  >
                    <p
                      style={task.textColor ? { color: task.textColor } : undefined}
                      className="truncate text-[8px] font-semibold leading-tight text-black"
                    >
                      {task.title}
                    </p>
                    {height >= 22 && (
                      <p className="truncate font-mono text-[6.5px] text-neutral-600">
                        {formatTimeDisplay(task.startTime)}–
                        {formatTimeDisplay(endTime)} · {formatDuration(duration)}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderMonthSheet = () => {
    const gridDates = getMonthGridDates(anchorDate, weekStartsOn);
    const weekdayLabels =
      weekStartsOn === 1
        ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
        : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const cellHeight =
      density === "compact"
        ? "min-h-[58px]"
        : density === "spacious"
          ? "min-h-[82px]"
          : "min-h-[70px]";
    const maxItems = density === "compact" ? 2 : density === "spacious" ? 4 : 3;

    return (
      <div className="border border-neutral-300 rounded-md overflow-hidden">
        <div className="grid grid-cols-7 border-b border-neutral-300 bg-neutral-50">
          {weekdayLabels.map((label) => (
            <div
              key={label}
              className="border-r border-neutral-200 last:border-r-0 py-1.5 text-center font-mono text-[9px] font-semibold uppercase tracking-wider text-neutral-600"
            >
              {label}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {gridDates.map((date, idx) => {
            const key = formatDateKey(date);
            const inMonth = isSameMonth(date, anchorDate);
            const dayTasks = tasks.filter((t) => t.date === key);
            return (
              <div
                key={key}
                className={`${cellHeight} border-b border-r border-neutral-200 p-1 min-w-0 ${
                  (idx + 1) % 7 === 0 ? "border-r-0" : ""
                } ${idx >= 35 ? "border-b-0" : ""} ${
                  !inMonth ? "bg-neutral-50/70" : "bg-white"
                }`}
              >
                <div
                  className={`mb-0.5 font-mono text-[9px] font-bold ${
                    inMonth ? "text-black" : "text-neutral-400"
                  }`}
                >
                  {date.getDate()}
                </div>
                <div className="space-y-0.5">
                  {dayTasks.slice(0, maxItems).map((task) => (
                    <div
                      key={task.id}
                      className={`truncate rounded px-1 py-[1px] text-[8px] font-medium ${
                        task.done ? "line-through text-neutral-400" : "text-black"
                      }`}
                      style={{
                        backgroundColor: task.color ? `${task.color}28` : "#f3f4f6",
                        color: !task.done && task.textColor ? task.textColor : undefined,
                      }}
                    >
                      {task.title}
                    </div>
                  ))}
                  {dayTasks.length > maxItems && (
                    <p className="font-mono text-[7px] text-neutral-500 px-0.5">
                      +{dayTasks.length - maxItems}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6 bg-black/55 backdrop-blur-sm print:p-0 print:bg-white print:backdrop-blur-none">
      {/* Backdrop click to close */}
      <div onClick={onClose} className="absolute inset-0 print:hidden" />

      {/* Dynamic @page print rule */}
      <style>{`
        @media print {
          @page {
            size: ${pageCssSize} ${orientation};
            margin: 10mm;
          }
          body * {
            visibility: hidden !important;
          }
          #cadence-print-sheet,
          #cadence-print-sheet * {
            visibility: visible !important;
          }
          #cadence-print-sheet {
            position: fixed !important;
            inset: 0 !important;
            width: 100% !important;
            height: auto !important;
            max-width: none !important;
            box-shadow: none !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>

      {/* Centered Modal Dialog */}
      <div className="relative z-10 flex w-full max-w-[1120px] max-h-[90vh] flex-col lg:flex-row overflow-y-auto lg:overflow-hidden rounded-[24px] sm:rounded-[28px] border border-black/10 bg-[#e5e5e7] shadow-[0_24px_80px_rgba(0,0,0,0.45)] animate-pop print:max-w-none print:max-h-none print:rounded-none print:border-0 print:shadow-none print:bg-white">
        {/* Left: Paper Preview Stage */}
        <div className="flex-1 flex flex-col items-center justify-center overflow-auto p-5 sm:p-8 print:p-0 print:block">
          <div
            id="cadence-print-sheet"
            style={scaleStyle}
            className={`flex w-full flex-col justify-between bg-white text-black shadow-[0_18px_50px_rgba(0,0,0,0.16)] p-6 sm:p-8 transition-all duration-200 ${
              orientation === "landscape" ? "max-w-[920px]" : "max-w-[600px]"
            } ${aspectRatioClass}`}
          >
            <div>
              {/* Sheet Header */}
              <div className="mb-5 flex items-center justify-between">
                <div className="flex items-baseline gap-2.5">
                  <h2 className="text-[22px] sm:text-[25px] font-extrabold tracking-tight leading-none text-black">
                    {monthLabel}
                  </h2>
                  {printView !== "month" && (
                    <span className="text-[19px] sm:text-[21px] font-semibold tracking-tight leading-none text-neutral-400">
                      W{weekNum}
                    </span>
                  )}
                </div>
                <img
                  src="/logo.png"
                  alt="Qweek"
                  className="h-8 w-8 object-contain"
                />
              </div>

              {printView === "tasks" && (
                <>
                  <div className="grid grid-cols-6 gap-x-4">
                    {monToFri.map((d) => renderTasksDayColumn(d, dayLineCount))}
                    <div className="flex flex-col gap-4 min-w-0">
                      {sat && renderTasksDayColumn(sat, weekendLineCount)}
                      {sun && renderTasksDayColumn(sun, weekendLineCount)}
                    </div>
                  </div>

                  {showSomeday && (
                    <div className="mt-6">
                      <h3 className="mb-2 text-[11px] font-bold tracking-tight text-black">
                        Someday
                      </h3>
                      <div className="grid grid-cols-3 gap-x-5">
                        {lists.slice(0, 3).map((list, idx) => {
                          const listTasks = tasks.filter(
                            (t) =>
                              t.date === null &&
                              (t.listId === list.id || (!t.listId && idx === 0))
                          );
                          const blanks = Math.max(
                            0,
                            somedayLineCount - listTasks.length
                          );
                          return (
                            <div key={list.id} className="min-w-0">
                              {listTasks.slice(0, somedayLineCount).map((task) => (
                                <div
                                  key={task.id}
                                  className={`flex items-center border-b border-neutral-200 px-0.5 truncate ${rowHeightClass} ${
                                    task.done
                                      ? "line-through text-neutral-400"
                                      : "text-black"
                                  }`}
                                >
                                  <span className="truncate">{task.title}</span>
                                </div>
                              ))}
                              {Array.from({ length: blanks }).map((_, i) => (
                                <div
                                  key={i}
                                  className={`border-b border-neutral-200 ${rowHeightClass}`}
                                />
                              ))}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}

              {printView === "calendar" && renderCalendarWeekSheet()}
              {printView === "month" && renderMonthSheet()}
            </div>

            {/* Sheet Footer */}
            <div className="mt-4 flex items-center justify-between text-[9.5px] font-medium text-neutral-500">
              <span>qweek.app</span>
              <span>
                {printView === "month"
                  ? monthLabel
                  : `${printView === "calendar" ? "Calendar" : "Tasks"} · W${weekNum}`}
              </span>
            </div>
          </div>

          <p className="mt-4 text-xs font-medium text-neutral-600 print:hidden">
            Page 1 of 1
          </p>
        </div>

        {/* Right: Print Controls Sidebar */}
        <aside className="w-full lg:w-[320px] shrink-0 border-t lg:border-t-0 lg:border-l border-black/10 bg-[#ececef] p-6 text-black flex flex-col justify-between print:hidden">
          <div>
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold tracking-tight text-black">Print</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close print preview"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-black/10 bg-white/70 text-neutral-700 hover:bg-white cursor-pointer transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Print View Mode Switch */}
            <div className="mb-4 grid grid-cols-3 rounded-full bg-[#dedee2] p-1">
              {(
                [
                  { id: "tasks", label: "Tasks" },
                  { id: "calendar", label: "Calendar" },
                  { id: "month", label: "Month" },
                ] as { id: PrintViewMode; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPrintView(opt.id)}
                  className={`rounded-full py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    printView === opt.id
                      ? "bg-black text-white shadow-sm"
                      : "text-neutral-700 hover:text-black"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Grouped Controls Card */}
            <div className="rounded-2xl bg-[#dedee2] p-4 space-y-3.5 text-sm">
              <label className="flex items-center justify-between gap-3">
                <span className="font-medium text-neutral-800">Paper size</span>
                <select
                  value={paperSize}
                  onChange={(e) => setPaperSize(e.target.value as PaperSize)}
                  className="bg-transparent text-right text-sm font-medium text-neutral-600 focus:outline-none cursor-pointer"
                >
                  <option value="letter">US Letter</option>
                  <option value="a4">A4</option>
                  <option value="legal">Legal</option>
                </select>
              </label>

              <label className="flex items-center justify-between gap-3">
                <span className="font-medium text-neutral-800">Orientation</span>
                <select
                  value={orientation}
                  onChange={(e) => setOrientation(e.target.value as Orientation)}
                  className="bg-transparent text-right text-sm font-medium text-neutral-600 focus:outline-none cursor-pointer"
                >
                  <option value="landscape">Landscape</option>
                  <option value="portrait">Portrait</option>
                </select>
              </label>

              <label className="flex items-center justify-between gap-3">
                <span className="font-medium text-neutral-800">Density</span>
                <select
                  value={density}
                  onChange={(e) => setDensity(e.target.value as Density)}
                  className="bg-transparent text-right text-sm font-medium text-neutral-600 focus:outline-none cursor-pointer"
                >
                  <option value="compact">Compact</option>
                  <option value="default">Default</option>
                  <option value="spacious">Spacious</option>
                </select>
              </label>

              <label className="flex items-center justify-between gap-3">
                <span className="font-medium text-neutral-800">Scale</span>
                <select
                  value={scale}
                  onChange={(e) => setScale(e.target.value as ScaleMode)}
                  className="bg-transparent text-right text-sm font-medium text-neutral-600 focus:outline-none cursor-pointer"
                >
                  <option value="fit">Fit to one page</option>
                  <option value="100">100%</option>
                  <option value="90">90%</option>
                </select>
              </label>

              {printView === "tasks" && (
                <div className="flex items-center justify-between pt-0.5">
                  <span className="font-medium text-neutral-800">Someday</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showSomeday}
                    onClick={() => setShowSomeday((v) => !v)}
                    className={`relative h-6 w-11 rounded-full transition-colors cursor-pointer ${
                      showSomeday ? "bg-black" : "bg-neutral-400"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                        showSomeday ? "left-[22px]" : "left-0.5"
                      }`}
                    />
                  </button>
                </div>
              )}
            </div>

            {/* Primary Actions */}
            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={triggerPrint}
                className="w-full rounded-full bg-black py-3 text-sm font-semibold text-white hover:bg-neutral-800 active:scale-[0.99] transition-all cursor-pointer"
              >
                Print
              </button>
              <button
                type="button"
                onClick={handleSavePdf}
                disabled={savingPdf}
                className="w-full rounded-full bg-[#dedee2] py-3 text-sm font-semibold text-neutral-900 hover:bg-[#d2d2d7] active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
              >
                {savingPdf ? "Generating PDF…" : "Save file"}
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
