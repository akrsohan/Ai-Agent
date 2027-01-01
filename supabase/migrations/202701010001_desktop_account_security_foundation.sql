-- Haptic desktop account foundation.
-- Website remains public-only. Account flows are provided by the desktop app.
-- Profile rows are created automatically for new Supabase Auth users.

create or replace function public.handle_new_haptic_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.haptic_profiles (id, email, display_name, plan, updated_at)
  values (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(coalesce(new.email, ''), '@', 1)),
    'free',
    now()
  )
  on conflict (id) do update
    set email = excluded.email,
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_haptic_profile on auth.users;
create trigger on_auth_user_created_haptic_profile
after insert on auth.users
for each row execute function public.handle_new_haptic_user();

create or replace function public.set_haptic_profile_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists haptic_profiles_updated_at on public.haptic_profiles;
create trigger haptic_profiles_updated_at
before update on public.haptic_profiles
for each row execute function public.set_haptic_profile_updated_at();

-- Users can read their profile and edit display_name only.
drop policy if exists "Users can view own profile" on public.haptic_profiles;
drop policy if exists "Users can upsert own profile" on public.haptic_profiles;
drop policy if exists "Users can update own profile" on public.haptic_profiles;
drop policy if exists "haptic_profiles_select_own" on public.haptic_profiles;
drop policy if exists "haptic_profiles_update_own" on public.haptic_profiles;

create policy "haptic_profiles_select_own"
  on public.haptic_profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy "haptic_profiles_update_own"
  on public.haptic_profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

revoke all on table public.haptic_profiles from anon, authenticated;
grant select on table public.haptic_profiles to authenticated;
grant update (display_name) on table public.haptic_profiles to authenticated;

-- Explicit per-user policies for project metadata and chat history.
drop policy if exists "Users manage own project metadata" on public.haptic_projects;
drop policy if exists "haptic_projects_select_own" on public.haptic_projects;
drop policy if exists "haptic_projects_insert_own" on public.haptic_projects;
drop policy if exists "haptic_projects_update_own" on public.haptic_projects;
drop policy if exists "haptic_projects_delete_own" on public.haptic_projects;

create policy "haptic_projects_select_own"
  on public.haptic_projects for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "haptic_projects_insert_own"
  on public.haptic_projects for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "haptic_projects_update_own"
  on public.haptic_projects for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "haptic_projects_delete_own"
  on public.haptic_projects for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users manage own chats" on public.haptic_chats;
drop policy if exists "haptic_chats_select_own" on public.haptic_chats;
drop policy if exists "haptic_chats_insert_own" on public.haptic_chats;
drop policy if exists "haptic_chats_update_own" on public.haptic_chats;
drop policy if exists "haptic_chats_delete_own" on public.haptic_chats;

create policy "haptic_chats_select_own"
  on public.haptic_chats for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "haptic_chats_insert_own"
  on public.haptic_chats for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "haptic_chats_update_own"
  on public.haptic_chats for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "haptic_chats_delete_own"
  on public.haptic_chats for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on table public.haptic_projects, public.haptic_chats from anon;
grant select, insert, update, delete on table public.haptic_projects, public.haptic_chats to authenticated;

create index if not exists idx_haptic_projects_user_last_opened
  on public.haptic_projects (user_id, last_opened_at desc);
