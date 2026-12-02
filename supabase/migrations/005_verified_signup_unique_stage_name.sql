-- Signup now verifies the email first (Supabase email code), then the singer sets a password.
-- Replaces the no-login application from 004.
--   * stage names are unique across the site (case and extra spaces ignored)
--   * apply_as_singer needs a logged-in user with a confirmed email, and uses that email
--   * no more photo uploads without login

-- 1. Unique stage names. Regular (full) names in singer_private can repeat.
create unique index if not exists singers_stage_name_unique
  on public.singers (lower(btrim(regexp_replace(stage_name, '\s+', ' ', 'g'))));

-- Live check for the signup form. Security definer so pending profiles count too;
-- returns only true/false, nothing about the other singer.
create or replace function public.stage_name_available(p_name text, p_exclude uuid default null) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (
    select 1 from singers
    where lower(btrim(regexp_replace(stage_name, '\s+', ' ', 'g'))) = lower(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')))
      and (p_exclude is null or id <> p_exclude)
  )
$$;
revoke all on function public.stage_name_available(text, uuid) from public;
grant execute on function public.stage_name_available(text, uuid) to anon, authenticated;

-- 2. Signup needs a verified login. The profile is created for that login and its email.
create or replace function public.apply_as_singer(
  p_full_name text, p_stage_name text, p_performer_type text, p_city text, p_instagram text,
  p_email text, p_phone text, p_whatsapp text, p_avatar_url text
) returns text
language plpgsql security definer set search_path = public, auth as $$
declare
  u auth.users%rowtype;
  nm text := btrim(regexp_replace(coalesce(p_stage_name, ''), '\s+', ' ', 'g'));
  sl text; sid uuid;
begin
  select * into u from auth.users where id = auth.uid();
  if u.id is null or u.email_confirmed_at is null then
    raise exception 'Please verify your email first' using errcode = 'P0001';
  end if;
  if length(btrim(coalesce(p_full_name, ''))) < 2 then raise exception 'Enter your full name' using errcode = 'P0001'; end if;
  if length(nm) < 2 or length(nm) > 60 then raise exception 'Stage name must be 2 to 60 characters' using errcode = 'P0001'; end if;
  if exists (select 1 from singers where user_id = u.id)
     or exists (select 1 from singer_private where lower(email) = lower(u.email)) then
    raise exception 'You already have a singer profile. Please log in.' using errcode = 'P0001';
  end if;
  if not public.stage_name_available(nm) then
    raise exception 'This stage name is already taken. Please choose another.' using errcode = 'P0001';
  end if;
  if p_avatar_url is not null and p_avatar_url !~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/singer-media/' then p_avatar_url := null; end if;
  sl := trim(both '-' from regexp_replace(lower(nm), '[^a-z0-9]+', '-', 'g'));
  if sl = '' then sl := 'singer'; end if;
  insert into singers (user_id, slug, stage_name, performer_type, city, instagram, avatar_url)
  values (u.id, sl, nm, p_performer_type, coalesce(nullif(p_city, ''), 'Shimla'), nullif(p_instagram, ''), p_avatar_url)
  returning id, slug into sid, sl;
  insert into singer_private (singer_id, full_name, email, phone, whatsapp)
  values (sid, btrim(p_full_name), lower(u.email), p_phone, nullif(p_whatsapp, ''));
  return sl;
exception when unique_violation then
  raise exception 'This stage name is already taken. Please choose another.' using errcode = 'P0001';
end $$;
revoke all on function public.apply_as_singer(text, text, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.apply_as_singer(text, text, text, text, text, text, text, text, text) to authenticated;

-- 3. Photos are uploaded after login now (into the user's own folder).
drop policy if exists apply_photo_upload on storage.objects;

notify pgrst, 'reload schema';
