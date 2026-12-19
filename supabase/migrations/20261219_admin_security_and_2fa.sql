-- ============================================================================
-- Migration: Admin security state (2FA TOTP, recovery codes, rate limiting,
--            and persistent token revocation)
-- Safety:    Additive only. Does not modify any existing portfolio tables.
-- Security:  RLS is enabled with zero public/anon/authenticated policies.
--            Only service_role can read/write this table.
-- ============================================================================

create table if not exists public.admin_security (
  id text primary key default 'singleton' check (id = 'singleton'),
  totp_enabled boolean not null default false,
  totp_secret_enc text,
  recovery_code_hashes jsonb not null default '[]'::jsonb,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  revoked_jtis jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.admin_security enable row level security;

revoke all on table public.admin_security from public, anon, authenticated;
grant select, insert, update on table public.admin_security to service_role;
