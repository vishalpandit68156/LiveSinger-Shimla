-- "Reels" on singer pages: singers upload their own performance videos (signup form and dashboard).
-- Run once in Supabase → SQL Editor, before the new website version goes live.

-- videos are media rows with placement 'reel'; poster_url is the still picture shown before play
alter table public.media drop constraint if exists media_placement_check;
alter table public.media add constraint media_placement_check check (placement in ('gallery', 'story', 'reel'));
alter table public.media add column if not exists poster_url text;

-- the website shrinks videos before upload; this stops anything bigger than 25 MB
update storage.buckets set file_size_limit = 26214400 where id = 'singer-media' and file_size_limit is null;

-- deleting a file also needs permission to see it: singers can list (and so remove) their own files
drop policy if exists media_own_read on storage.objects;
create policy media_own_read on storage.objects for select to authenticated
  using (bucket_id = 'singer-media' and (storage.foldername(name))[1] = auth.uid()::text);
