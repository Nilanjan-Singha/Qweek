# Qweek

A free, minimalist task + calendar alternative to Tweek — no subscriptions, ever.

## Screenshots

### Tasks View
![Qweek Tasks View](public/screenshots/tasks-view.png)

### Calendar View
![Qweek Calendar View](public/screenshots/calendar-view.png)

## Features

- **Tasks & Calendar modes** — switch between a ruled-line weekly board (with Someday columns) and an hourly week/month calendar via the floating toggle.
- **Rich task cards** — subtasks, notes, priorities with soft tints, custom accent & text colors, tags, reminders, and recurring rules.
- **Drag & drop** — reschedule across days/hours, drag to resize event durations (15m steps), and right-click to duplicate & paste.
- **Focus Timer** — full-screen deep-work countdown with presets, session dots, and task linking.
- **Workspaces** — separate spaces for Personal, Project Tracking, or anything custom.
- **Themes & Stickers** — 10 pure dark and soft pastel themes, plus optional hand-drawn `trazo-stickers` on desktop Tasks mode.
- **Print & Export** — print preview modal (Tasks, Calendar, Month) with image-to-PDF export, plus JSON & `.ics` backup/import.
- **Cloud Sync & Auth** — optional Supabase Auth (Google + Email), cross-device Postgres sync, and two-way Google Calendar sync. Works in Guest mode out of the box.
- **Installable PWA** — responsive across mobile, tablet, and desktop.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Optional Cloud Setup

1. Copy `.env.example` to `.env.local` and fill in your Supabase and Google OAuth credentials.
2. Run `supabase/schema.sql` in your Supabase SQL Editor.
3. Add `http://localhost:3000/auth/callback` (Supabase) and `http://localhost:3000/api/integrations/google/callback` (Google Cloud Console) to your allowed redirect URIs.

## Keyboard Shortcuts

Press `?` anywhere in the app (or visit **Profile → Hotkeys**) to view all shortcuts.

## Stack

Next.js · React · TypeScript · Tailwind CSS · Supabase · `lucide-react` · `trazo-stickers` · `html2canvas-pro` · `jspdf`
