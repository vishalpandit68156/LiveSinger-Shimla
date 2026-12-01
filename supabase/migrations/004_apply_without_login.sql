-- New singers apply without logging in first. The application is saved with no
-- login attached (user_id null). When the singer later logs in with the same
-- email (email code), the profile is linked to their login automatically.

alter table public.singers alter column user_id drop not null;

-- slug check compared user_id, which breaks when it is null
create or replace function public.singers_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare base text; n int := 1;
begin
  if concat_ws(' ', new.stage_name, new.tagline, new.bio) ~* '([0-9][ -]?){10}|whats ?app|wa\.me|call me|contact me' then
    raise exception 'Public profile mein phone number ya contact details allowed nahi hain' using errcode = 'P0001';
  end if;
  if not public.is_admin() then
    if tg_op = 'INSERT' then
      new.status := 'pending_review';
      new.verified := false; new.rating := 0; new.review_count := 0; new.gigs_done := 0; new.view_count := 0; new.admin_note := null; new.approved_at := null;
    else
      if current_setting('lss.bump', true) = '1' then return new; end if;
      if coalesce(current_setting('lss.claim', true), '') <> '1' then new.user_id := old.user_id; end if;
      new.view_count := old.view_count;
      new.verified := old.verified; new.rating := old.rating; new.review_count := old.review_count; new.approved_at := old.approved_at;
      new.gigs_done := old.gigs_done; new.admin_note := old.admin_note;
      new.status := case when old.status = 'rejected' then 'pending_review' else old.status end;
    end if;
  end if;
  if public.is_admin() and tg_op = 'UPDATE' and new.status = 'approved' and old.status <> 'approved' then
    new.approved_at := now(); new.verified := true;
  end if;
  if tg_op = 'INSERT' or new.slug <> old.slug then
    base := new.slug;
    while exists (select 1 from public.singers where slug = new.slug and id <> new.id) loop
      n := n + 1; new.slug := base || '-' || n;
    end loop;
  end if;
  new.updated_at := now();
  return new;
end $$;

-- Public signup: anyone can apply. Status is always pending_review (guard), admin reviews it.
create or replace function public.apply_as_singer(
  p_full_name text, p_stage_name text, p_performer_type text, p_city text, p_instagram text,
  p_email text, p_phone text, p_whatsapp text, p_avatar_url text
) returns text
language plpgsql security definer set search_path = public as $$
declare e text := lower(trim(p_email)); nm text := trim(coalesce(nullif(trim(p_stage_name), ''), p_full_name)); sl text; sid uuid;
begin
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Enter a valid email address' using errcode = 'P0001'; end if;
  if length(trim(p_full_name)) < 2 then raise exception 'Enter your full name' using errcode = 'P0001'; end if;
  if exists (select 1 from singer_private where lower(email) = e) then
    raise exception 'A singer profile already exists for this email. Please log in.' using errcode = 'P0001';
  end if;
  if p_avatar_url is not null and p_avatar_url !~ '^https://[a-z0-9]+\.supabase\.co/storage/v1/object/public/singer-media/' then p_avatar_url := null; end if;
  sl := trim(both '-' from regexp_replace(lower(nm), '[^a-z0-9]+', '-', 'g'));
  if sl = '' then sl := 'singer'; end if;
  insert into singers (user_id, slug, stage_name, performer_type, city, instagram, avatar_url)
  values ((select u.id from auth.users u where u.id = auth.uid() and lower(u.email) = e), sl, nm, p_performer_type, coalesce(nullif(p_city, ''), 'Shimla'), nullif(p_instagram, ''), p_avatar_url)
  returning id, slug into sid, sl;
  insert into singer_private (singer_id, full_name, email, phone, whatsapp)
  values (sid, trim(p_full_name), e, p_phone, nullif(p_whatsapp, ''));
  return sl;
end $$;
revoke all on function public.apply_as_singer(text, text, text, text, text, text, text, text, text) from public;
grant execute on function public.apply_as_singer(text, text, text, text, text, text, text, text, text) to anon, authenticated;

-- Link an application to the login with the same email.
create or replace function public.claim_singer_profile() returns void
language plpgsql security definer set search_path = public, auth as $$
declare e text := lower((select email from auth.users where id = auth.uid()));
begin
  if e is null or exists (select 1 from singers where user_id = auth.uid()) then return; end if;
  perform set_config('lss.claim', '1', true);
  update singers s set user_id = auth.uid()
  from singer_private p
  where p.singer_id = s.id and s.user_id is null and lower(p.email) = e;
  perform set_config('lss.claim', '0', true);
end $$;
revoke all on function public.claim_singer_profile() from public;
grant execute on function public.claim_singer_profile() to authenticated;

-- Profile photo before login: only into singer-media/applications/
drop policy if exists apply_photo_upload on storage.objects;
create policy apply_photo_upload on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'singer-media' and (storage.foldername(name))[1] = 'applications');

notify pgrst, 'reload schema';
