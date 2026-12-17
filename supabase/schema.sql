-- ============================================================================
-- AKUL SHARMA — SUPABASE / POSTGRESQL SCHEMA & ROW LEVEL SECURITY POLICIES
-- Ready to execute in Supabase SQL Editor when connecting production backend.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid unique not null,
  display_name text not null,
  primary_tagline text not null,
  supporting_tagline text not null,
  role_label text not null default '',
  short_introduction text not null default '',
  biography jsonb not null default '{}'::jsonb,
  location text not null default '',
  profile_photo_url text not null default '',
  profile_photo_alt text not null default '',
  hero_config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete cascade,
  slug text unique not null,
  title text not null,
  short_description text not null,
  detailed_description text not null default '',
  cover_image_url text not null default '',
  screenshots jsonb not null default '[]'::jsonb,
  tech_stack jsonb not null default '[]'::jsonb,
  category text not null check (category in (
    'Web Development',
    'Android Development',
    'AI-Powered Applications',
    'Experimental Projects'
  )),
  key_features jsonb not null default '[]'::jsonb,
  development_challenges jsonb not null default '[]'::jsonb,
  github_url text not null default '',
  live_demo_url text not null default '',
  status text not null default 'draft' check (status in ('draft', 'published', 'archived', 'placeholder')),
  featured boolean not null default false,
  is_placeholder boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_projects_status_category on public.projects(status, category);

create or replace function public.enforce_max_two_featured_projects()
returns trigger
language plpgsql
as $$
declare
  featured_count integer;
begin
  if new.featured = true then
    if new.category = 'Android Development' then
      raise exception 'Android Development projects cannot be featured on the Projects page.'
        using errcode = 'check_violation';
    end if;

    if new.status not in ('published', 'placeholder') then
      raise exception 'Only published or visible projects can be featured.'
        using errcode = 'check_violation';
    end if;

    select count(*)
      into featured_count
      from public.projects
     where featured = true
       and id <> new.id;

    if featured_count >= 2 then
      raise exception 'A maximum of 2 projects can be featured at any given time.'
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_max_two_featured_projects on public.projects;
create trigger trg_enforce_max_two_featured_projects
  before insert or update of featured, category, status on public.projects
  for each row
  execute function public.enforce_max_two_featured_projects();

-- 3. android_apps
create table if not exists public.android_apps (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete cascade,
  slug text unique not null,
  name text not null,
  icon_url text not null default '',
  short_introduction text not null,
  detailed_description text not null default '',
  screenshots jsonb not null default '[]'::jsonb,
  core_features jsonb not null default '[]'::jsonb,
  kotlin_and_android_tech jsonb not null default '[]'::jsonb,
  architecture_info text not null default '',
  ai_capabilities text not null default '',
  development_story text not null default '',
  github_url text not null default '',
  apk_download_url text not null default '',
  demo_video_url text not null default '',
  status text not null default 'draft' check (status in ('draft', 'published', 'archived', 'placeholder')),
  featured boolean not null default false,
  is_placeholder boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_android_apps_status on public.android_apps(status);

-- 4. education
create table if not exists public.education (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete cascade,
  degree text not null,
  branch text not null,
  institution text not null default '',
  academic_year text not null default '',
  cgpa text not null default '',
  sgpa text not null default '',
  is_current boolean not null default false,
  notes text not null default '',
  order_index integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. achievements
create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete cascade,
  title text not null,
  category text not null check (category in ('Academic', 'Hackathon', 'Competition', 'Technical', 'Milestone')),
  date_label text not null default '',
  issuer_or_context text not null default '',
  description text not null default '',
  external_url text not null default '',
  media_url text not null default '',
  featured boolean not null default false,
  is_verified_initial boolean not null default false,
  status text not null default 'published' check (status in ('draft', 'published', 'archived', 'placeholder')),
  order_index integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. certifications
create table if not exists public.certifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete cascade,
  name text not null,
  issuing_organization text not null,
  issue_date text not null default '',
  credential_id text not null default '',
  verification_url text not null default '',
  certificate_image_url text not null default '',
  featured boolean not null default true,
  order_index integer not null default 0,
  status text not null default 'published' check (status in ('draft', 'published', 'archived', 'placeholder')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. skills (Technology Stack)
create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete cascade,
  name text not null,
  group_name text not null check (char_length(trim(group_name)) > 0),
  icon_key text not null default 'code',
  level_label text not null default '',
  description text not null default '',
  order_index integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_skills_published_order on public.skills(published, order_index);

-- 7b. learning_interests (Currently Exploring topics)
create table if not exists public.learning_interests (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete cascade,
  title text not null,
  description text not null default '',
  order_index integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_learning_interests_published_order on public.learning_interests(published, order_index);

-- 8. social_links
create table if not exists public.social_links (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete cascade,
  linkedin text not null default '',
  github text not null default '',
  email text not null default '',
  additional_links jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 9. site_settings
create table if not exists public.site_settings (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete cascade,
  site_title text not null,
  tagline text not null,
  meta_description text not null default '',
  canonical_domain_note text not null default '',
  default_theme text not null default 'light' check (default_theme in ('dark', 'light', 'multicolor', 'vibgyor')),
  vibgyor_preset text not null default 'blue' check (vibgyor_preset in ('violet', 'indigo', 'blue', 'green', 'yellow', 'orange', 'red')),
  show_android_lab_in_nav boolean not null default true,
  show_certifications_section boolean not null default true,
  contact_form_note text not null default '',
  updated_at timestamptz not null default now()
);

-- 10. contact_inquiries (write-only for public, admin-only read)
create table if not exists public.contact_inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  subject text not null default '',
  message text not null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- ROW LEVEL SECURITY (Single Admin Write / Public Published Read)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.android_apps enable row level security;
alter table public.education enable row level security;
alter table public.achievements enable row level security;
alter table public.certifications enable row level security;
alter table public.skills enable row level security;
alter table public.learning_interests enable row level security;
alter table public.social_links enable row level security;
alter table public.site_settings enable row level security;
alter table public.contact_inquiries enable row level security;

-- Helper: Replace '<AKUL_ADMIN_UUID>' with Akul Sharma's Supabase Auth user UUID
create or replace function public.is_portfolio_admin()
returns boolean
language sql
stable
as $$
  select auth.uid() is not null
    and exists (
      select 1 from public.profiles p where p.owner_user_id = auth.uid()
    );
$$;

-- Public Read Policies (Published / Publicly Visible Content Only)
create policy "Public read profiles" on public.profiles for select using (true);
create policy "Public read published projects" on public.projects for select using (status in ('published', 'placeholder'));
create policy "Public read published android apps" on public.android_apps for select using (status in ('published', 'placeholder'));
create policy "Public read education" on public.education for select using (true);
create policy "Public read published achievements" on public.achievements for select using (status = 'published');
create policy "Public read published certifications" on public.certifications for select using (status = 'published');
create policy "Public read published skills" on public.skills for select using (published = true);
create policy "Public read published learning interests" on public.learning_interests for select using (published = true);
create policy "Public read social links" on public.social_links for select using (true);
create policy "Public read site settings" on public.site_settings for select using (true);
create policy "Public insert contact inquiries" on public.contact_inquiries for insert with check (true);

-- Single Administrator Full Control Policies
create policy "Admin manage profiles" on public.profiles for all using (auth.uid() = owner_user_id) with check (auth.uid() = owner_user_id);
create policy "Admin manage projects" on public.projects for all using (public.is_portfolio_admin()) with check (public.is_portfolio_admin());
create policy "Admin manage android apps" on public.android_apps for all using (public.is_portfolio_admin()) with check (public.is_portfolio_admin());
create policy "Admin manage education" on public.education for all using (public.is_portfolio_admin()) with check (public.is_portfolio_admin());
create policy "Admin manage achievements" on public.achievements for all using (public.is_portfolio_admin()) with check (public.is_portfolio_admin());
create policy "Admin manage certifications" on public.certifications for all using (public.is_portfolio_admin()) with check (public.is_portfolio_admin());
create policy "Admin manage skills" on public.skills for all using (public.is_portfolio_admin()) with check (public.is_portfolio_admin());
create policy "Admin manage learning interests" on public.learning_interests for all using (public.is_portfolio_admin()) with check (public.is_portfolio_admin());
create policy "Admin manage social links" on public.social_links for all using (public.is_portfolio_admin()) with check (public.is_portfolio_admin());
create policy "Admin manage site settings" on public.site_settings for all using (public.is_portfolio_admin()) with check (public.is_portfolio_admin());
create policy "Admin read contact inquiries" on public.contact_inquiries for select using (public.is_portfolio_admin());
create policy "Admin delete contact inquiries" on public.contact_inquiries for delete using (public.is_portfolio_admin());
