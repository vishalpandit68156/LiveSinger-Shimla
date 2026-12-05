-- 008: WhatsApp alert to the owner on every new booking request, and booker details in the singer dashboard.
--
-- Safe to run more than once. Nothing is sent until the WhatsApp secrets are saved in Vault (see README,
-- "WhatsApp booking alerts"). A failed alert never blocks the booking itself.

create extension if not exists pg_net;

-- ───────── sending ─────────
-- Two ways to send, whichever secrets exist (both can be set):
--  1. Simple API link (CallMeBot, TextMeBot and similar): Vault secret `whatsapp_alert_url` holds the full
--     link WITHOUT the text, e.g. https://api.callmebot.com/whatsapp.php?phone=919XXXXXXXXX&apikey=123456
--     The message is added as the `text` parameter.
--  2. Official WhatsApp Cloud API (Meta): Vault secrets `whatsapp_cloud_token`, `whatsapp_cloud_phone_id` and
--     `whatsapp_alert_to` (owner number with country code, digits only). Sends the approved template
--     `booking_alert` (language en) with 6 body variables: singer, booked by, phone, date and occasion, venue, reference.
create or replace function public.whatsapp_secret(n text) returns text
language sql stable security definer set search_path = public, vault as $$
  select nullif(trim(decrypted_secret), '') from vault.decrypted_secrets where name = n limit 1
$$;

create or replace function public.whatsapp_send(msg text, vars text[] default null) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare
  url text := public.whatsapp_secret('whatsapp_alert_url');
  token text := public.whatsapp_secret('whatsapp_cloud_token');
  phone_id text := public.whatsapp_secret('whatsapp_cloud_phone_id');
  to_num text := regexp_replace(coalesce(public.whatsapp_secret('whatsapp_alert_to'), ''), '\D', '', 'g');
  params jsonb;
  sent int := 0;
begin
  if url is not null then
    perform net.http_get(url := url, params := jsonb_build_object('text', msg), timeout_milliseconds := 10000);
    sent := sent + 1;
  end if;
  if token is not null and phone_id is not null and to_num <> '' then
    -- Meta rejects template variables that are empty or contain new lines or tabs
    select coalesce(jsonb_agg(jsonb_build_object('type', 'text', 'text',
             coalesce(nullif(left(regexp_replace(v, '\s+', ' ', 'g'), 200), ''), '-'))), '[]'::jsonb)
      into params
      from unnest(coalesce(vars, array[msg])) v;
    perform net.http_post(
      url := 'https://graph.facebook.com/v21.0/' || phone_id || '/messages',
      headers := jsonb_build_object('Authorization', 'Bearer ' || token, 'Content-Type', 'application/json'),
      body := jsonb_build_object(
        'messaging_product', 'whatsapp', 'to', to_num, 'type', 'template',
        'template', jsonb_build_object(
          'name', 'booking_alert',
          'language', jsonb_build_object('code', 'en'),
          'components', jsonb_build_array(jsonb_build_object('type', 'body', 'parameters', params)))),
      timeout_milliseconds := 10000);
    sent := sent + 1;
  end if;
  return sent;
end $$;

-- only the database itself (the trigger below) and the SQL editor may send
revoke all on function public.whatsapp_secret(text) from public, anon, authenticated;
revoke all on function public.whatsapp_send(text, text[]) from public, anon, authenticated;

create or replace function public.booking_whatsapp_alert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  singer text; pkg text; who text; kind text; msg text; day text; tm text;
begin
  select stage_name into singer from singers where id = new.singer_id;
  select name into pkg from packages where id = new.package_id;
  kind := case new.contact->>'type' when 'hotel' then 'Hotel' when 'company' then 'Company' when 'individual' then 'Individual' else 'Client' end;
  who := coalesce(nullif(new.contact->>'name', ''), 'Client') || ' (' || kind || coalesce(', ' || nullif(new.contact->>'org', ''), '') || ')';
  day := to_char(new.event_date, 'Dy DD Mon YYYY');
  tm := coalesce(to_char(new.start_time, 'HH12:MI AM'), '');
  msg := '🎤 *New booking request*' || chr(10) ||
    'Singer: *' || coalesce(singer, '?') || '*' || chr(10) ||
    'Booked by: ' || who || chr(10) ||
    'Phone: +91 ' || coalesce(new.contact->>'phone', '') ||
      coalesce(chr(10) || 'Email: ' || nullif(new.contact->>'email', ''), '') || chr(10) ||
    'Date: ' || day || ' ' || tm || chr(10) ||
    'Occasion: ' || coalesce(new.event_type, '') || chr(10) ||
    'Venue: ' || coalesce(new.venue, '') ||
      case when coalesce(new.guests, 0) > 0 then ' · ' || new.guests || ' guests' else '' end || chr(10) ||
    'Package: ' || coalesce(pkg, 'Package') || ' · Rs ' || new.total || chr(10) ||
    coalesce('Notes: ' || nullif(left(new.notes, 300), '') || chr(10), '') ||
    'Ref: ' || new.code || chr(10) ||
    'https://livesingershimla.com/admin/bookings';
  perform public.whatsapp_send(msg, array[
    coalesce(singer, '?'), who, '+91 ' || coalesce(new.contact->>'phone', ''),
    day || ' ' || tm || ', ' || coalesce(new.event_type, ''), coalesce(new.venue, ''), new.code]);
  return new;
exception when others then
  -- the booking must always go through, even if WhatsApp is down or not set up
  raise warning 'booking whatsapp alert failed: %', sqlerrm;
  return new;
end $$;

drop trigger if exists trg_booking_whatsapp on public.bookings;
create trigger trg_booking_whatsapp after insert on public.bookings
for each row execute function public.booking_whatsapp_alert();

-- ───────── singer dashboard ─────────
-- A singer now sees every booking for them, including new requests, with who booked
-- (name, hotel/company and type) but still WITHOUT the client's phone or email.
drop function if exists public.my_bookings();
create function public.my_bookings() returns table (
  id uuid, code text, event_date date, start_time time, event_type text, venue text, guests int, package_name text,
  status text, payout int, booker_name text, booker_org text, booker_type text, notes text, created_at timestamptz
) language sql stable security definer set search_path = public as $$
  select b.id, b.code, b.event_date, b.start_time, b.event_type, b.venue, b.guests, p.name,
         b.status, round(b.total * (1 - coalesce(sp.commission_pct, 20) / 100.0))::int,
         b.contact->>'name', b.contact->>'org', b.contact->>'type', b.notes, b.created_at
  from public.bookings b
  join public.singers s on s.id = b.singer_id and s.user_id = auth.uid()
  left join public.packages p on p.id = b.package_id
  left join public.singer_private sp on sp.singer_id = s.id
  order by b.event_date desc
$$;
revoke all on function public.my_bookings() from public, anon;
grant execute on function public.my_bookings() to authenticated;

notify pgrst, 'reload schema';
