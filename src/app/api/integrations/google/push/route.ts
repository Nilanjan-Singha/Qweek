import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

interface PushPayload {
  action: "upsert" | "delete";
  taskId: string;
  title?: string;
  notes?: string;
  date?: string | null;
  startTime?: string;
  durationMinutes?: number;
  timeZone?: string;
}

function addOneDay(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const next = new Date(y, m - 1, d + 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(next.getDate()).padStart(2, "0")}`;
}

function buildEventBody(payload: PushPayload) {
  const tz = payload.timeZone || "UTC";
  const body: Record<string, unknown> = {
    summary: payload.title || "(No title)",
    description: payload.notes || "",
  };

  if (payload.date && payload.startTime) {
    const [y, m, d] = payload.date.split("-").map(Number);
    const [hh, mm] = payload.startTime.split(":").map(Number);
    const duration = Math.max(15, payload.durationMinutes || 60);

    const startLocal = `${payload.date}T${String(hh).padStart(2, "0")}:${String(
      mm || 0
    ).padStart(2, "0")}:00`;
    const endDt = new Date(y, m - 1, d, hh, (mm || 0) + duration);
    const endDateKey = `${endDt.getFullYear()}-${String(
      endDt.getMonth() + 1
    ).padStart(2, "0")}-${String(endDt.getDate()).padStart(2, "0")}`;
    const endLocal = `${endDateKey}T${String(endDt.getHours()).padStart(
      2,
      "0"
    )}:${String(endDt.getMinutes()).padStart(2, "0")}:00`;

    body.start = { dateTime: startLocal, timeZone: tz };
    body.end = { dateTime: endLocal, timeZone: tz };
  } else if (payload.date) {
    body.start = { date: payload.date };
    body.end = { date: addOneDay(payload.date) };
  }

  return body;
}

export async function POST(request: Request) {
  const supabase = await getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: tokenRow } = await supabase
    .from("integration_tokens")
    .select("access_token, calendar_id")
    .eq("user_id", user.id)
    .eq("provider", "google")
    .maybeSingle();

  if (!tokenRow?.access_token) {
    return NextResponse.json(
      { error: "Google Calendar not connected" },
      { status: 400 }
    );
  }

  let payload: PushPayload;
  try {
    payload = (await request.json()) as PushPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const calendarId = encodeURIComponent(tokenRow.calendar_id || "primary");
  const isExistingGcal = payload.taskId.startsWith("gcal-");
  const gcalId = isExistingGcal ? payload.taskId.slice(5) : null;

  // DELETE action
  if (payload.action === "delete") {
    if (!gcalId) {
      return NextResponse.json({ ok: true, skipped: true });
    }
    const delRes = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(
        gcalId
      )}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${tokenRow.access_token}` },
      }
    );
    if (!delRes.ok && delRes.status !== 404 && delRes.status !== 410) {
      return NextResponse.json(
        { error: "Failed to delete Google Calendar event" },
        { status: 502 }
      );
    }
    return NextResponse.json({ ok: true, deleted: true });
  }

  // UPSERT action (skip unscheduled Someday items with no date)
  if (!payload.date) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  const eventBody = buildEventBody(payload);
  const endpoint = gcalId
    ? `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(
        gcalId
      )}`
    : `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events`;

  const res = await fetch(endpoint, {
    method: gcalId ? "PATCH" : "POST",
    headers: {
      Authorization: `Bearer ${tokenRow.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(eventBody),
  });

  if (!res.ok) {
    const detail = await res.text();
    return NextResponse.json(
      { error: "Google Calendar push failed", detail },
      { status: 502 }
    );
  }

  const saved = (await res.json()) as { id: string };
  return NextResponse.json({
    ok: true,
    googleEventId: saved.id,
  });
}
