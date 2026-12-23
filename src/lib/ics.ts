import { Task } from "./types";

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function unescapeIcsText(value: string): string {
  return value
    .replace(/\\n/g, "\n")
    .replace(/\\;/g, ";")
    .replace(/\\,/g, ",")
    .replace(/\\\\/g, "\\");
}

function toIcsDate(dateKey: string): string {
  return dateKey.replace(/-/g, "");
}

function toIcsDateTimeLocal(dateKey: string, time24: string): string {
  const [hh, mm] = time24.split(":");
  return `${toIcsDate(dateKey)}T${String(hh).padStart(2, "0")}${String(mm || "00").padStart(2, "0")}00`;
}

function addMinutesToDateTime(dateKey: string, time24: string, minutes: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const [hh, mm] = time24.split(":").map(Number);
  const dt = new Date(y, m - 1, d, hh, mm + minutes);
  const yy = dt.getFullYear();
  const mo = String(dt.getMonth() + 1).padStart(2, "0");
  const da = String(dt.getDate()).padStart(2, "0");
  const h2 = String(dt.getHours()).padStart(2, "0");
  const m2 = String(dt.getMinutes()).padStart(2, "0");
  return `${yy}${mo}${da}T${h2}${m2}00`;
}

export function exportTasksToIcs(tasks: Task[]): string {
  const scheduled = tasks.filter((t) => t.date);
  const now = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Qweek//Weekly Planner//EN",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:Qweek",
  ];

  for (const task of scheduled) {
    if (!task.date) continue;
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${task.id}@qweek.app`);
    lines.push(`DTSTAMP:${now}`);

    if (task.startTime) {
      lines.push(`DTSTART:${toIcsDateTimeLocal(task.date, task.startTime)}`);
      lines.push(
        `DTEND:${addMinutesToDateTime(task.date, task.startTime, task.durationMinutes || 60)}`
      );
    } else {
      lines.push(`DTSTART;VALUE=DATE:${toIcsDate(task.date)}`);
    }

    lines.push(`SUMMARY:${escapeIcsText(task.title)}`);

    const descParts: string[] = [];
    if (task.notes) descParts.push(task.notes);
    if (task.subtasks.length > 0) {
      descParts.push(
        task.subtasks.map((s) => `${s.done ? "[x]" : "[ ]"} ${s.title}`).join("\n")
      );
    }
    if (descParts.length > 0) {
      lines.push(`DESCRIPTION:${escapeIcsText(descParts.join("\n\n"))}`);
    }

    if (task.recurrence !== "none") {
      const rruleMap: Record<string, string> = {
        daily: "FREQ=DAILY",
        weekdays: "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR",
        weekly: "FREQ=WEEKLY",
        monthly: "FREQ=MONTHLY",
        yearly: "FREQ=YEARLY",
      };
      if (rruleMap[task.recurrence]) {
        lines.push(`RRULE:${rruleMap[task.recurrence]}`);
      }
    }

    lines.push(`STATUS:${task.done ? "COMPLETED" : "NEEDS-ACTION"}`);
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function parseIcsToTasks(icsContent: string, startOrder: number): Task[] {
  const unfolded = icsContent.replace(/\r?\n[ \t]/g, "");
  const blocks = unfolded.split("BEGIN:VEVENT").slice(1);
  const imported: Task[] = [];

  blocks.forEach((rawBlock, index) => {
    const block = rawBlock.split("END:VEVENT")[0] || "";
    const lines = block.split(/\r?\n/);

    let summary = "";
    let description = "";
    let date: string | null = null;
    let startTime: string | undefined;
    let done = false;

    for (const line of lines) {
      const colonIdx = line.indexOf(":");
      if (colonIdx === -1) continue;
      const keyPart = line.slice(0, colonIdx).toUpperCase();
      const val = line.slice(colonIdx + 1).trim();

      if (keyPart === "SUMMARY") {
        summary = unescapeIcsText(val);
      } else if (keyPart === "DESCRIPTION") {
        description = unescapeIcsText(val);
      } else if (keyPart.startsWith("DTSTART")) {
        const match = val.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/);
        if (match) {
          date = `${match[1]}-${match[2]}-${match[3]}`;
          if (match[4] && match[5]) {
            startTime = `${match[4]}:${match[5]}`;
          }
        }
      } else if (keyPart === "STATUS" && val.toUpperCase() === "COMPLETED") {
        done = true;
      }
    }

    if (!summary) return;

    imported.push({
      id: `ics-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
      title: summary,
      notes: description || undefined,
      date,
      startTime,
      durationMinutes: startTime ? 60 : undefined,
      done,
      subtasks: [],
      recurrence: "none",
      order: startOrder + index,
      createdAt: new Date().toISOString(),
    });
  });

  return imported;
}
