import { NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return NextResponse.json(
      {
        configured: false,
        message:
          "Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REDIRECT_URI to .env.local to enable live Google Calendar sync.",
      },
      { status: 503 }
    );
  }

  const supabase = await getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase not configured" },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: tokenRow } = await supabase
    .from("integration_tokens")
    .select("access_token, calendar_id, sync_token")
    .eq("user_id", user.id)
    .eq("provider", "google")
    .maybeSingle();

  if (!tokenRow?.access_token) {
    return NextResponse.json(
      { error: "Google Calendar not connected for this account" },
      { status: 400 }
    );
  }

  const calendarId = encodeURIComponent(tokenRow.calendar_id || "primary");
  const timeMin = new Date(Date.now() - 30 * 86400000).toISOString();
  const url = `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events?singleEvents=true&timeMin=${encodeURIComponent(
    timeMin
  )}&maxResults=250`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${tokenRow.access_token}` },
  });

  if (!res.ok) {
    return NextResponse.json(
      { error: "Failed to fetch Google Calendar events", status: res.status },
      { status: 502 }
    );
  }

  const payload = await res.json();
  return NextResponse.json({
    configured: true,
    eventsCount: Array.isArray(payload.items) ? payload.items.length : 0,
    events: payload.items || [],
  });
}
