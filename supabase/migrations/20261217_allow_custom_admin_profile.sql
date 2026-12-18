-- Allow the singleton portfolio profile to work with
-- custom Express Admin authentication without Supabase Auth users.
--
-- Preserve the existing UNIQUE constraint and all RLS policies.

alter table public.profiles
alter column owner_user_id drop not null;
