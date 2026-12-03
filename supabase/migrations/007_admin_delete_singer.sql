-- Admin can permanently delete a singer: profile, private details, packages, photos,
-- reviews, bookings, queued emails, admin notifications and the singer's login account.
-- Run once in Supabase → SQL Editor.

create or replace function public.admin_delete_singer(sid uuid) returns uuid
language plpgsql security definer set search_path = public, auth as $$
declare
  uid uuid;
begin
  if not public.is_admin() then
    raise exception 'Only admins can delete singers' using errcode = '42501';
  end if;

  select user_id into uid from public.singers where id = sid;
  if not found then
    raise exception 'Singer not found' using errcode = 'P0002';
  end if;

  -- bookings and their reviews do not cascade from singers, remove them first
  delete from public.reviews where singer_id = sid or booking_id in (select id from public.bookings where singer_id = sid);
  delete from public.bookings where singer_id = sid;
  delete from public.admin_notifications where ref_id = sid;
  -- singer_private, packages, media and email_queue cascade; feedback is kept (singer_id set null)
  delete from public.singers where id = sid;

  -- remove the login too, but never an admin's account
  if uid is not null and not exists (select 1 from public.admins where user_id = uid) then
    delete from auth.users where id = uid;
  end if;

  return uid; -- the site uses this to clear the singer's uploaded files from storage
end $$;

revoke all on function public.admin_delete_singer(uuid) from public, anon;
grant execute on function public.admin_delete_singer(uuid) to authenticated;

-- let admins list and remove any singer's uploaded files (folders are <user_id>/...)
drop policy if exists admin_list_files on storage.objects;
create policy admin_list_files on storage.objects for select to authenticated
  using (bucket_id in ('singer-media', 'singer-private') and public.is_admin());
drop policy if exists admin_remove_files on storage.objects;
create policy admin_remove_files on storage.objects for delete to authenticated
  using (bucket_id in ('singer-media', 'singer-private') and public.is_admin());
