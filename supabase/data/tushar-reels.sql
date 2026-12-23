-- Tushar's five performance videos in the Reels slider of his profile.
-- The files are part of the website (public/videos), so they use no Supabase storage or bandwidth.
-- Run after migrations/008_singer_reels.sql. Safe to run again.
insert into public.media (singer_id, kind, placement, path, url, poster_url, sort)
select s.id, 'video', 'reel', '/videos/' || v.file || '.mp4', '/videos/' || v.file || '.mp4', '/videos/' || v.file || '.jpg', v.sort
from public.singers s, (values
  ('live-singer-in-shimla-hotel-night', 0),
  ('live-show-in-shimla-band', 1),
  ('club-night-live-singer-shimla', 2),
  ('best-singer-in-shimla', 3),
  ('hotel-lawn-live-music-shimla', 4)
) as v(file, sort)
where s.slug = 'tushar-live'
  and not exists (select 1 from public.media m where m.singer_id = s.id and m.path = '/videos/' || v.file || '.mp4');
