-- New Supabase projects no longer give anon/authenticated automatic access to tables
-- created with SQL. Grant only what the app needs; row level security still decides which rows.
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;

-- public site (logged out): RLS limits rows to approved singers
grant select on public.singers, public.packages, public.media, public.reviews to anon;
grant insert on public.bookings to anon;

-- logged-in singers and admins
grant select, insert, update, delete on public.singers, public.singer_private, public.packages, public.media,
  public.hotels, public.bookings, public.reviews, public.admin_notifications to authenticated;
grant select, insert on public.feedback to authenticated;
grant select on public.email_queue, public.admins to authenticated;

notify pgrst, 'reload schema';
