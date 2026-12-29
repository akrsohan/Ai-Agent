-- Haptic Cloud Backend Schema (Metadata & Chat Sync Only)
-- Local-First Guarantee: Source code and project files are NEVER uploaded here.
-- Run this SQL inside your Supabase Dashboard → SQL Editor.

-- 1. User Profiles
create table if not exists public.haptic_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text,
  plan text not null default 'free' check (plan in ('free', 'pro', 'ultimate')),
  updated_at timestamptz not null default now()
);

alter table public.haptic_profiles enable row level security;

create policy "Users can view own profile"
  on public.haptic_profiles for select
  using (auth.uid() = id);

create policy "Users can upsert own profile"
  on public.haptic_profiles for insert
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.haptic_profiles for update
  using (auth.uid() = id);

-- 2. Project Metadata (names & hashes only, NO source code or local paths)
create table if not exists public.haptic_projects (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  last_opened_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.haptic_projects enable row level security;

create policy "Users manage own project metadata"
  on public.haptic_projects for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Chat History Metadata
create table if not exists public.haptic_chats (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  project_key text not null,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  provider_id text,
  model text,
  failover_from text,
  created_at timestamptz not null default now()
);

create index if not exists idx_haptic_chats_user_project
  on public.haptic_chats (user_id, project_key, created_at);

alter table public.haptic_chats enable row level security;

create policy "Users manage own chats"
  on public.haptic_chats for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Explicit table grants for Supabase authenticated users (RLS still enforces row ownership)
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.haptic_profiles to authenticated;
grant select, insert, update, delete on table public.haptic_projects to authenticated;
grant select, insert, update, delete on table public.haptic_chats to authenticated;
