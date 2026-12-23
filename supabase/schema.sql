-- Qweek Backend Schema (Supabase Postgres + Row Level Security)
-- Run this SQL inside your Supabase Dashboard -> SQL Editor.

-- 1. User Workspaces (tasks, someday lists, settings, profile, stickers)
create table if not exists public.workspaces (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.workspaces enable row level security;

create policy "Users can view their own workspace"
  on public.workspaces for select
  using (auth.uid() = user_id);

create policy "Users can insert their own workspace"
  on public.workspaces for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own workspace"
  on public.workspaces for update
  using (auth.uid() = user_id);

-- 2. External Calendar OAuth Tokens (Google Calendar & Outlook)
create table if not exists public.integration_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('google', 'outlook')),
  access_token text not null,
  refresh_token text,
  expires_at timestamptz,
  calendar_id text,
  sync_token text,
  updated_at timestamptz not null default now(),
  unique (user_id, provider)
);

alter table public.integration_tokens enable row level security;

create policy "Users manage their own integration tokens"
  on public.integration_tokens for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Email Reminder Delivery Log (prevents duplicate sends)
create table if not exists public.email_reminder_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id text not null,
  sent_for_date text not null,
  sent_at timestamptz not null default now(),
  unique (user_id, task_id, sent_for_date)
);

alter table public.email_reminder_log enable row level security;

create policy "Users view their own reminder logs"
  on public.email_reminder_log for select
  using (auth.uid() = user_id);
