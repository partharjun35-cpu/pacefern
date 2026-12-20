-- Account deletion
-- Lets a signed-in user delete their own account and every row that belongs
-- to it. SECURITY DEFINER is required to remove the auth.users row; the
-- function only ever acts on auth.uid(), so a user cannot delete anyone else.
-- All user tables reference auth.users(id) ON DELETE CASCADE.
-- ----------------------------------------------------------------------------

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

  -- Explicit deletes in case a future table is added without cascade.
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
