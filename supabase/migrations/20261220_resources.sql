-- ============================================================================
-- STUDYFLOW resources table (study-app links / embedded viewer)
-- Run this whole file once in the Supabase SQL Editor.
-- Safe to run again.
-- ============================================================================

create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null check (char_length(title) between 1 and 120),
  url text not null check (char_length(url) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists resources_user_idx on public.resources (user_id, created_at desc);

-- updated_at trigger
drop trigger if exists resources_set_updated_at on public.resources;
create trigger resources_set_updated_at
  before update on public.resources
  for each row execute function public.set_updated_at();

-- RLS
alter table public.resources enable row level security;

drop policy if exists "resources_select_own" on public.resources;
create policy "resources_select_own" on public.resources
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "resources_insert_own" on public.resources;
create policy "resources_insert_own" on public.resources
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "resources_update_own" on public.resources;
create policy "resources_update_own" on public.resources
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "resources_delete_own" on public.resources;
create policy "resources_delete_own" on public.resources
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.resources to authenticated;

-- Keep account deletion aware of the new table.
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  delete from public.resources where user_id = uid;
  delete from public.notes where user_id = uid;
  delete from public.schedule_sessions where user_id = uid;
  delete from public.exam_chapters where user_id = uid;
  delete from public.exams where user_id = uid;
  delete from public.tasks where user_id = uid;
  delete from public.chapters where user_id = uid;
  delete from public.subjects where user_id = uid;
  delete from public.profiles where id = uid;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_own_account() from public;
revoke all on function public.delete_own_account() from anon;
grant execute on function public.delete_own_account() to authenticated;