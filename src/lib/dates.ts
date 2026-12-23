export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getTodayKey(): string {
  return formatDateKey(new Date());
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  return next;
}

export function addDaysKey(key: string, days: number): string {
  return formatDateKey(addDays(parseDateKey(key), days));
}

export function startOfWeek(date: Date, weekStartsOn: 0 | 1 = 1): Date {
  const day = date.getDay();
  const diff = (day - weekStartsOn + 7) % 7;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - diff);
}

export function getWeekDates(anchor: Date, weekStartsOn: 0 | 1 = 1): Date[] {
  const start = startOfWeek(anchor, weekStartsOn);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function getMonthGridDates(anchor: Date, weekStartsOn: 0 | 1 = 1): Date[] {
  const firstOfMonth = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const gridStart = startOfWeek(firstOfMonth, weekStartsOn);
  return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
}

export function isSameMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

export function formatWeekdayShort(date: Date): string {
  return date.toLocaleDateString(undefined, { weekday: "short" }).toUpperCase();
}

export function formatMonthYear(date: Date): string {
  return date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

export function formatWeekRange(dates: Date[]): string {
  if (dates.length === 0) return "";
  const first = dates[0];
  const last = dates[dates.length - 1];
  const sameMonth = first.getMonth() === last.getMonth();
  const sameYear = first.getFullYear() === last.getFullYear();

  if (sameMonth && sameYear) {
    const m = first.toLocaleDateString(undefined, { month: "long" });
    return `${m} ${first.getDate()} – ${last.getDate()}, ${last.getFullYear()}`;
  }
  if (sameYear) {
    const m1 = first.toLocaleDateString(undefined, { month: "short" });
    const m2 = last.toLocaleDateString(undefined, { month: "short" });
    return `${m1} ${first.getDate()} – ${m2} ${last.getDate()}, ${last.getFullYear()}`;
  }
  return `${first.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })} – ${last.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;
}

export function formatFriendlyDate(key: string): string {
  const date = parseDateKey(key);
  const today = getTodayKey();
  if (key === today) return "Today";
  if (key === addDaysKey(today, 1)) return "Tomorrow";
  if (key === addDaysKey(today, -1)) return "Yesterday";
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function formatTimeDisplay(time24: string): string {
  const [hStr, mStr] = time24.split(":");
  const h = Number(hStr);
  const m = Number(mStr || 0);
  if (Number.isNaN(h)) return time24;
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12} ${period}` : `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function getNextRecurrenceDate(
  dateKey: string,
  recurrence: "daily" | "weekdays" | "weekly" | "monthly" | "yearly"
): string {
  const d = parseDateKey(dateKey);
  if (recurrence === "daily") {
    return formatDateKey(addDays(d, 1));
  }
  if (recurrence === "weekdays") {
    let next = addDays(d, 1);
    while (next.getDay() === 0 || next.getDay() === 6) {
      next = addDays(next, 1);
    }
    return formatDateKey(next);
  }
  if (recurrence === "weekly") {
    return formatDateKey(addDays(d, 7));
  }
  if (recurrence === "monthly") {
    const next = new Date(d.getFullYear(), d.getMonth() + 1, d.getDate());
    return formatDateKey(next);
  }
  return formatDateKey(new Date(d.getFullYear() + 1, d.getMonth(), d.getDate()));
}

export function timeToMinutes(time24: string): number {
  const [h, m] = time24.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(mins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 55, mins));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function getISOWeekNumber(date: Date): number {
  const temp = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dayNum = (temp.getDay() + 6) % 7;
  temp.setDate(temp.getDate() - dayNum + 3);
  const firstThursday = new Date(temp.getFullYear(), 0, 4);
  const firstDayNum = (firstThursday.getDay() + 6) % 7;
  firstThursday.setDate(firstThursday.getDate() - firstDayNum + 3);
  const diff = temp.getTime() - firstThursday.getTime();
  return 1 + Math.round(diff / (7 * 24 * 60 * 60 * 1000));
}

export function formatShortDayMonth(date: Date): string {
  const day = date.getDate();
  const mon = date.toLocaleDateString(undefined, { month: "short" });
  return `${day} ${mon}`;
}

export function formatEndTime(startTime: string, durationMinutes = 60): string {
  return minutesToTime(timeToMinutes(startTime) + durationMinutes);
}

export function formatDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  if (safe < 60) return `${safe}m`;
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}
