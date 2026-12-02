-- Simple signup: only the stage name is required at signup. Mobile number can be added later.
alter table public.singer_private alter column phone drop not null;
