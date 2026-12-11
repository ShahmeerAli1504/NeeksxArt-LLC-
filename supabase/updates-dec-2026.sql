-- Dec 2026: Google reviews added by hand from Dashboard → Reviews.
-- Run once in Supabase → SQL Editor. Safe to run again.
-- (Until it's run, Google reviews are still saved and shown: they're stored as 'site' reviews tagged "Google review".)
alter table public.reviews drop constraint if exists reviews_source_check;
alter table public.reviews add constraint reviews_source_check check (source in ('site', 'yelp', 'google'));

-- move any Google reviews saved before this ran over to the new source
update public.reviews set source = 'google', product = null where source = 'site' and product = 'Google review';
