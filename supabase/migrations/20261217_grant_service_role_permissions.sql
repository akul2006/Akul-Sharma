-- ============================================================================
-- Migration: Grant table-level permissions on public schema to service_role
-- Purpose:   Fix PostgreSQL 42501 ("permission denied for table ...") when
--            accessing tables via server-side SUPABASE_SERVICE_ROLE_KEY.
-- Safety:    Non-destructive. Preserves all 11 tables, existing data, and RLS.
-- ============================================================================

grant usage on schema public to service_role;

grant select, insert, update, delete on table
  public.profiles,
  public.projects,
  public.android_apps,
  public.education,
  public.achievements,
  public.certifications,
  public.skills,
  public.learning_interests,
  public.social_links,
  public.site_settings,
  public.contact_inquiries
to service_role;

grant usage, select on all sequences in schema public to service_role;
