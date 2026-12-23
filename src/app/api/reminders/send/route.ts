import { NextResponse } from "next/server";

interface SendReminderBody {
  to: string;
  taskTitle: string;
  date?: string;
  reminderTime?: string;
}

export async function POST(request: Request) {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail =
    process.env.REMINDERS_FROM_EMAIL || "Qweek <reminders@example.com>";

  // Optional cron protection when invoked by a scheduled job
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const auth = request.headers.get("authorization");
    if (auth !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  if (!apiKey) {
    return NextResponse.json(
      {
        configured: false,
        message:
          "Add RESEND_API_KEY and REMINDERS_FROM_EMAIL to .env.local to send email reminders.",
      },
      { status: 503 }
    );
  }

  let body: SendReminderBody;
  try {
    body = (await request.json()) as SendReminderBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.to || !body.taskTitle) {
    return NextResponse.json(
      { error: "Fields 'to' and 'taskTitle' are required." },
      { status: 400 }
    );
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [body.to],
      subject: `Reminder: ${body.taskTitle}`,
      text: `You have a reminder in Qweek:\n\n${body.taskTitle}${
        body.date ? `\nDate: ${body.date}` : ""
      }${body.reminderTime ? `\nTime: ${body.reminderTime}` : ""}`,
    }),
  });

  if (!res.ok) {
    const detail = await res.text();
    return NextResponse.json(
      { error: "Failed to send reminder email", detail },
      { status: 502 }
    );
  }

  const data = await res.json();
  return NextResponse.json({ ok: true, id: data.id });
}
