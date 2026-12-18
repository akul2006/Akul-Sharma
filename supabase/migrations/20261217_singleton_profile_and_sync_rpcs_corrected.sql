-- ============================================================================
-- Migration: Singleton profile enforcement and collection sync RPCs
-- Target: Existing portfolio schema.sql (11 tables)
-- IMPORTANT:
--   * This replaces the unexecuted 20261217_singleton_profile_and_sync_rpcs.sql.
--   * Do not rerun schema.sql or the two previously applied migrations.
--   * Empty arrays intentionally clear the corresponding collection.
--   * All collection writes are atomic within their individual RPC call.
-- ============================================================================

-- 1. Enforce at most one custom-auth portfolio profile.
-- This assumes owner_user_id has already been made nullable and there are
-- currently no duplicate rows with owner_user_id IS NULL.
create unique index if not exists idx_profiles_singleton_null_owner
  on public.profiles ((1))
  where owner_user_id is null;

-- 2. Shared payload validation. Returns every incoming UUID after rejecting
-- non-object entries, missing/invalid IDs, and duplicate IDs.
create or replace function public.portfolio_sync_ids(
  p_items jsonb,
  p_section text
)
returns uuid[]
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_item jsonb;
  v_id_text text;
  v_ids uuid[];
  v_count bigint;
  v_distinct_count bigint;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception '% payload must be a JSON array.', p_section
      using errcode = 'invalid_parameter_value';
  end if;

  for v_item in
    select e.item
      from jsonb_array_elements(p_items) as e(item)
  loop
    if jsonb_typeof(v_item) <> 'object' then
      raise exception '% entries must be JSON objects.', p_section
        using errcode = 'invalid_parameter_value';
    end if;

    v_id_text := v_item->>'id';

    if v_id_text is null or trim(v_id_text) = '' then
      raise exception '% entries must contain a non-empty UUID id.', p_section
        using errcode = 'invalid_parameter_value';
    end if;

    begin
      perform v_id_text::uuid;
    exception
      when invalid_text_representation then
        raise exception '% contains an invalid UUID: %', p_section, v_id_text
          using errcode = 'invalid_parameter_value';
    end;
  end loop;

  select
    coalesce(array_agg(x.id), '{}'::uuid[]),
    count(*),
    count(distinct x.id)
  into v_ids, v_count, v_distinct_count
  from (
    select (e.item->>'id')::uuid as id
      from jsonb_array_elements(p_items) as e(item)
  ) as x;

  if v_count <> v_distinct_count then
    raise exception '% contains duplicate IDs.', p_section
      using errcode = 'invalid_parameter_value';
  end if;

  return v_ids;
end;
$$;

-- 3. Bootstrap the single portfolio profile and its one-to-one companion rows.
-- Existing profile/social/settings data is never overwritten on retry.
create or replace function public.ensure_singleton_portfolio(
  p_display_name text default 'Akul Sharma',
  p_primary_tagline text default 'Building Ideas Into Reality',
  p_supporting_tagline text default 'BTech Computer Technology · Software & Android Development',
  p_role_label text default '',
  p_short_introduction text default '',
  p_biography jsonb default '{}'::jsonb,
  p_location text default '',
  p_profile_photo_url text default '',
  p_profile_photo_alt text default 'Akul Sharma portrait',
  p_hero_config jsonb default '{}'::jsonb,
  p_site_title text default 'Akul Sharma — Building Ideas Into Reality',
  p_tagline text default 'Building Ideas Into Reality',
  p_meta_description text default '',
  p_default_theme text default 'light',
  p_vibgyor_preset text default 'blue'
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_profile_id uuid;
begin
  select p.id
    into v_profile_id
    from public.profiles as p
   where p.owner_user_id is null
   limit 1;

  if v_profile_id is null then
    insert into public.profiles (
      owner_user_id, display_name, primary_tagline, supporting_tagline,
      role_label, short_introduction, biography, location,
      profile_photo_url, profile_photo_alt, hero_config
    )
    values (
      null,
      coalesce(nullif(trim(p_display_name), ''), 'Akul Sharma'),
      coalesce(nullif(trim(p_primary_tagline), ''), 'Building Ideas Into Reality'),
      coalesce(nullif(trim(p_supporting_tagline), ''),
        'BTech Computer Technology · Software & Android Development'),
      coalesce(p_role_label, ''),
      coalesce(p_short_introduction, ''),
      coalesce(p_biography, '{}'::jsonb),
      coalesce(p_location, ''),
      coalesce(p_profile_photo_url, ''),
      coalesce(p_profile_photo_alt, ''),
      coalesce(p_hero_config, '{}'::jsonb)
    )
    on conflict do nothing
    returning id into v_profile_id;

    -- A concurrent request may have inserted the singleton row first.
    if v_profile_id is null then
      select p.id
        into v_profile_id
        from public.profiles as p
       where p.owner_user_id is null
       limit 1;
    end if;
  end if;

  if v_profile_id is null then
    raise exception 'Unable to initialize singleton portfolio profile.';
  end if;

  insert into public.social_links (profile_id)
  values (v_profile_id)
  on conflict (profile_id) do nothing;

  insert into public.site_settings (
    profile_id, site_title, tagline, meta_description,
    default_theme, vibgyor_preset
  )
  values (
    v_profile_id,
    coalesce(nullif(trim(p_site_title), ''),
      'Akul Sharma — Building Ideas Into Reality'),
    coalesce(nullif(trim(p_tagline), ''), 'Building Ideas Into Reality'),
    coalesce(p_meta_description, ''),
    coalesce(nullif(trim(p_default_theme), ''), 'light'),
    coalesce(nullif(trim(p_vibgyor_preset), ''), 'blue')
  )
  on conflict (profile_id) do nothing;

  return v_profile_id;
end;
$$;

-- 4. Projects. Existing featured rows are unfeatured before replacements are
-- featured, avoiding a transient violation of the max-two trigger.
create or replace function public.sync_projects_section(
  p_profile_id uuid,
  p_items jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_incoming_ids uuid[];
  v_featured_ids uuid[];
  v_elem jsonb;
  v_id uuid;
begin
  if p_profile_id is null then
    raise exception 'Invalid or unknown profile_id.'
      using errcode = 'foreign_key_violation';
  end if;

  perform 1 from public.profiles where id = p_profile_id for update;
  if not found then
    raise exception 'Invalid or unknown profile_id.'
      using errcode = 'foreign_key_violation';
  end if;

  v_incoming_ids := public.portfolio_sync_ids(p_items, 'Projects');

  select coalesce(
    array_agg((e.item->>'id')::uuid)
      filter (where coalesce((e.item->>'featured')::boolean, false)),
    '{}'::uuid[]
  )
  into v_featured_ids
  from jsonb_array_elements(p_items) as e(item);

  if exists (
    select 1 from public.projects
     where id = any(v_incoming_ids)
       and profile_id is distinct from p_profile_id
  ) then
    raise exception 'One or more project IDs belong to another profile.'
      using errcode = 'check_violation';
  end if;

  delete from public.projects
   where profile_id = p_profile_id
     and not (id = any(v_incoming_ids));

  update public.projects
     set featured = false
   where profile_id = p_profile_id
     and featured = true
     and not (id = any(v_featured_ids));

  for v_elem in
    select e.item from jsonb_array_elements(p_items) as e(item)
  loop
    v_id := (v_elem->>'id')::uuid;

    insert into public.projects (
      id, profile_id, slug, title, short_description, detailed_description,
      cover_image_url, screenshots, tech_stack, category, key_features,
      development_challenges, github_url, live_demo_url, status, featured,
      is_placeholder, created_at, updated_at
    )
    values (
      v_id, p_profile_id,
      coalesce(v_elem->>'slug', ''),
      coalesce(v_elem->>'title', ''),
      coalesce(v_elem->>'shortDescription', ''),
      coalesce(v_elem->>'detailedDescription', ''),
      coalesce(v_elem->>'coverImageUrl', ''),
      coalesce(v_elem->'screenshots', '[]'::jsonb),
      coalesce(v_elem->'techStack', '[]'::jsonb),
      coalesce(v_elem->>'category', ''),
      coalesce(v_elem->'keyFeatures', '[]'::jsonb),
      coalesce(v_elem->'developmentChallenges', '[]'::jsonb),
      coalesce(v_elem->>'githubUrl', ''),
      coalesce(v_elem->>'liveDemoUrl', ''),
      coalesce(v_elem->>'status', 'draft'),
      coalesce((v_elem->>'featured')::boolean, false),
      coalesce((v_elem->>'isPlaceholder')::boolean, false),
      coalesce(nullif(v_elem->>'createdAt', '')::timestamptz, now()),
      coalesce(nullif(v_elem->>'updatedAt', '')::timestamptz, now())
    )
    on conflict (id) do update set
      slug = excluded.slug,
      title = excluded.title,
      short_description = excluded.short_description,
      detailed_description = excluded.detailed_description,
      cover_image_url = excluded.cover_image_url,
      screenshots = excluded.screenshots,
      tech_stack = excluded.tech_stack,
      category = excluded.category,
      key_features = excluded.key_features,
      development_challenges = excluded.development_challenges,
      github_url = excluded.github_url,
      live_demo_url = excluded.live_demo_url,
      status = excluded.status,
      featured = excluded.featured,
      is_placeholder = excluded.is_placeholder,
      updated_at = excluded.updated_at;
  end loop;
end;
$$;

-- 5. Android apps.
create or replace function public.sync_android_apps_section(
  p_profile_id uuid,
  p_items jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_incoming_ids uuid[];
  v_elem jsonb;
  v_id uuid;
begin
  if p_profile_id is null then
    raise exception 'Invalid or unknown profile_id.'
      using errcode = 'foreign_key_violation';
  end if;
  perform 1 from public.profiles where id = p_profile_id for update;
  if not found then
    raise exception 'Invalid or unknown profile_id.'
      using errcode = 'foreign_key_violation';
  end if;

  v_incoming_ids := public.portfolio_sync_ids(p_items, 'Android apps');

  if exists (
    select 1 from public.android_apps
     where id = any(v_incoming_ids)
       and profile_id is distinct from p_profile_id
  ) then
    raise exception 'One or more Android app IDs belong to another profile.'
      using errcode = 'check_violation';
  end if;

  delete from public.android_apps
   where profile_id = p_profile_id
     and not (id = any(v_incoming_ids));

  for v_elem in
    select e.item from jsonb_array_elements(p_items) as e(item)
  loop
    v_id := (v_elem->>'id')::uuid;
    insert into public.android_apps (
      id, profile_id, slug, name, icon_url, short_introduction,
      detailed_description, screenshots, core_features, kotlin_and_android_tech,
      architecture_info, ai_capabilities, development_story, github_url,
      apk_download_url, demo_video_url, status, featured, is_placeholder,
      created_at, updated_at
    )
    values (
      v_id, p_profile_id,
      coalesce(v_elem->>'slug', ''),
      coalesce(v_elem->>'name', ''),
      coalesce(v_elem->>'iconUrl', ''),
      coalesce(v_elem->>'shortIntroduction', ''),
      coalesce(v_elem->>'detailedDescription', ''),
      coalesce(v_elem->'screenshots', '[]'::jsonb),
      coalesce(v_elem->'coreFeatures', '[]'::jsonb),
      coalesce(v_elem->'kotlinAndAndroidTech', '[]'::jsonb),
      coalesce(v_elem->>'architectureInfo', ''),
      coalesce(v_elem->>'aiCapabilities', ''),
      coalesce(v_elem->>'developmentStory', ''),
      coalesce(v_elem->>'githubUrl', ''),
      coalesce(v_elem->>'apkDownloadUrl', ''),
      coalesce(v_elem->>'demoVideoUrl', ''),
      coalesce(v_elem->>'status', 'draft'),
      coalesce((v_elem->>'featured')::boolean, false),
      coalesce((v_elem->>'isPlaceholder')::boolean, false),
      coalesce(nullif(v_elem->>'createdAt', '')::timestamptz, now()),
      coalesce(nullif(v_elem->>'updatedAt', '')::timestamptz, now())
    )
    on conflict (id) do update set
      slug = excluded.slug,
      name = excluded.name,
      icon_url = excluded.icon_url,
      short_introduction = excluded.short_introduction,
      detailed_description = excluded.detailed_description,
      screenshots = excluded.screenshots,
      core_features = excluded.core_features,
      kotlin_and_android_tech = excluded.kotlin_and_android_tech,
      architecture_info = excluded.architecture_info,
      ai_capabilities = excluded.ai_capabilities,
      development_story = excluded.development_story,
      github_url = excluded.github_url,
      apk_download_url = excluded.apk_download_url,
      demo_video_url = excluded.demo_video_url,
      status = excluded.status,
      featured = excluded.featured,
      is_placeholder = excluded.is_placeholder,
      updated_at = excluded.updated_at;
  end loop;
end;
$$;

-- 6. Education.
create or replace function public.sync_education_section(
  p_profile_id uuid,
  p_items jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_incoming_ids uuid[];
  v_elem jsonb;
  v_idx integer := 0;
  v_id uuid;
begin
  if p_profile_id is null then
    raise exception 'Invalid or unknown profile_id.'
      using errcode = 'foreign_key_violation';
  end if;
  perform 1 from public.profiles where id = p_profile_id for update;
  if not found then
    raise exception 'Invalid or unknown profile_id.'
      using errcode = 'foreign_key_violation';
  end if;

  v_incoming_ids := public.portfolio_sync_ids(p_items, 'Education');

  if exists (
    select 1 from public.education
     where id = any(v_incoming_ids)
       and profile_id is distinct from p_profile_id
  ) then
    raise exception 'One or more education IDs belong to another profile.'
      using errcode = 'check_violation';
  end if;

  delete from public.education
   where profile_id = p_profile_id
     and not (id = any(v_incoming_ids));

  for v_elem in
    select e.item from jsonb_array_elements(p_items) as e(item)
  loop
    v_idx := v_idx + 1;
    v_id := (v_elem->>'id')::uuid;
    insert into public.education (
      id, profile_id, degree, branch, institution, academic_year, cgpa, sgpa,
      is_current, notes, order_index, created_at, updated_at
    )
    values (
      v_id, p_profile_id,
      coalesce(v_elem->>'degree', ''),
      coalesce(v_elem->>'branch', ''),
      coalesce(v_elem->>'institution', ''),
      coalesce(v_elem->>'academicYear', ''),
      coalesce(v_elem->>'cgpa', ''),
      coalesce(v_elem->>'sgpa', ''),
      coalesce((v_elem->>'isCurrent')::boolean, false),
      coalesce(v_elem->>'notes', ''),
      coalesce((v_elem->>'orderIndex')::integer, v_idx),
      coalesce(nullif(v_elem->>'createdAt', '')::timestamptz, now()),
      now()
    )
    on conflict (id) do update set
      degree = excluded.degree,
      branch = excluded.branch,
      institution = excluded.institution,
      academic_year = excluded.academic_year,
      cgpa = excluded.cgpa,
      sgpa = excluded.sgpa,
      is_current = excluded.is_current,
      notes = excluded.notes,
      order_index = excluded.order_index,
      updated_at = excluded.updated_at;
  end loop;
end;
$$;

-- 7. Achievements.
create or replace function public.sync_achievements_section(
  p_profile_id uuid,
  p_items jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_incoming_ids uuid[];
  v_elem jsonb;
  v_idx integer := 0;
  v_id uuid;
begin
  if p_profile_id is null then
    raise exception 'Invalid or unknown profile_id.'
      using errcode = 'foreign_key_violation';
  end if;
  perform 1 from public.profiles where id = p_profile_id for update;
  if not found then
    raise exception 'Invalid or unknown profile_id.'
      using errcode = 'foreign_key_violation';
  end if;

  v_incoming_ids := public.portfolio_sync_ids(p_items, 'Achievements');

  if exists (
    select 1 from public.achievements
     where id = any(v_incoming_ids)
       and profile_id is distinct from p_profile_id
  ) then
    raise exception 'One or more achievement IDs belong to another profile.'
      using errcode = 'check_violation';
  end if;

  delete from public.achievements
   where profile_id = p_profile_id
     and not (id = any(v_incoming_ids));

  for v_elem in
    select e.item from jsonb_array_elements(p_items) as e(item)
  loop
    v_idx := v_idx + 1;
    v_id := (v_elem->>'id')::uuid;
    insert into public.achievements (
      id, profile_id, title, category, date_label, issuer_or_context,
      description, external_url, media_url, featured, is_verified_initial,
      status, order_index, created_at, updated_at
    )
    values (
      v_id, p_profile_id,
      coalesce(v_elem->>'title', ''),
      coalesce(v_elem->>'category', ''),
      coalesce(v_elem->>'dateLabel', ''),
      coalesce(v_elem->>'issuerOrContext', ''),
      coalesce(v_elem->>'description', ''),
      coalesce(v_elem->>'externalUrl', ''),
      coalesce(v_elem->>'mediaUrl', ''),
      coalesce((v_elem->>'featured')::boolean, false),
      coalesce((v_elem->>'isVerifiedInitial')::boolean, false),
      coalesce(v_elem->>'status', 'published'),
      coalesce((v_elem->>'orderIndex')::integer, v_idx),
      coalesce(nullif(v_elem->>'createdAt', '')::timestamptz, now()),
      now()
    )
    on conflict (id) do update set
      title = excluded.title,
      category = excluded.category,
      date_label = excluded.date_label,
      issuer_or_context = excluded.issuer_or_context,
      description = excluded.description,
      external_url = excluded.external_url,
      media_url = excluded.media_url,
      featured = excluded.featured,
      is_verified_initial = excluded.is_verified_initial,
      status = excluded.status,
      order_index = excluded.order_index,
      updated_at = excluded.updated_at;
  end loop;
end;
$$;

-- 8. Certifications.
create or replace function public.sync_certifications_section(
  p_profile_id uuid,
  p_items jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_incoming_ids uuid[];
  v_elem jsonb;
  v_idx integer := 0;
  v_id uuid;
begin
  if p_profile_id is null then
    raise exception 'Invalid or unknown profile_id.'
      using errcode = 'foreign_key_violation';
  end if;
  perform 1 from public.profiles where id = p_profile_id for update;
  if not found then
    raise exception 'Invalid or unknown profile_id.'
      using errcode = 'foreign_key_violation';
  end if;

  v_incoming_ids := public.portfolio_sync_ids(p_items, 'Certifications');

  if exists (
    select 1 from public.certifications
     where id = any(v_incoming_ids)
       and profile_id is distinct from p_profile_id
  ) then
    raise exception 'One or more certification IDs belong to another profile.'
      using errcode = 'check_violation';
  end if;

  delete from public.certifications
   where profile_id = p_profile_id
     and not (id = any(v_incoming_ids));

  for v_elem in
    select e.item from jsonb_array_elements(p_items) as e(item)
  loop
    v_idx := v_idx + 1;
    v_id := (v_elem->>'id')::uuid;
    insert into public.certifications (
      id, profile_id, name, issuing_organization, issue_date, credential_id,
      verification_url, certificate_image_url, featured, order_index, status,
      created_at, updated_at
    )
    values (
      v_id, p_profile_id,
      coalesce(v_elem->>'name', ''),
      coalesce(v_elem->>'issuingOrganization', ''),
      coalesce(v_elem->>'issueDate', ''),
      coalesce(v_elem->>'credentialId', ''),
      coalesce(v_elem->>'verificationUrl', ''),
      coalesce(v_elem->>'certificateImageUrl', ''),
      coalesce((v_elem->>'featured')::boolean, true),
      coalesce((v_elem->>'orderIndex')::integer, v_idx),
      coalesce(v_elem->>'status', 'published'),
      coalesce(nullif(v_elem->>'createdAt', '')::timestamptz, now()),
      now()
    )
    on conflict (id) do update set
      name = excluded.name,
      issuing_organization = excluded.issuing_organization,
      issue_date = excluded.issue_date,
      credential_id = excluded.credential_id,
      verification_url = excluded.verification_url,
      certificate_image_url = excluded.certificate_image_url,
      featured = excluded.featured,
      order_index = excluded.order_index,
      status = excluded.status,
      updated_at = excluded.updated_at;
  end loop;
end;
$$;

-- 9. Skills. Application's `group` field maps to database `group_name`.
create or replace function public.sync_skills_section(
  p_profile_id uuid,
  p_items jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_incoming_ids uuid[];
  v_elem jsonb;
  v_idx integer := 0;
  v_id uuid;
begin
  if p_profile_id is null then
    raise exception 'Invalid or unknown profile_id.'
      using errcode = 'foreign_key_violation';
  end if;
  perform 1 from public.profiles where id = p_profile_id for update;
  if not found then
    raise exception 'Invalid or unknown profile_id.'
      using errcode = 'foreign_key_violation';
  end if;

  v_incoming_ids := public.portfolio_sync_ids(p_items, 'Skills');

  if exists (
    select 1 from public.skills
     where id = any(v_incoming_ids)
       and profile_id is distinct from p_profile_id
  ) then
    raise exception 'One or more skill IDs belong to another profile.'
      using errcode = 'check_violation';
  end if;

  delete from public.skills
   where profile_id = p_profile_id
     and not (id = any(v_incoming_ids));

  for v_elem in
    select e.item from jsonb_array_elements(p_items) as e(item)
  loop
    v_idx := v_idx + 1;
    v_id := (v_elem->>'id')::uuid;
    insert into public.skills (
      id, profile_id, name, group_name, icon_key, level_label, description,
      order_index, published, created_at, updated_at
    )
    values (
      v_id, p_profile_id,
      coalesce(v_elem->>'name', ''),
      coalesce(v_elem->>'group', ''),
      coalesce(nullif(v_elem->>'iconKey', ''), 'code'),
      coalesce(v_elem->>'levelLabel', ''),
      coalesce(v_elem->>'description', ''),
      coalesce((v_elem->>'orderIndex')::integer, v_idx),
      coalesce((v_elem->>'published')::boolean, true),
      coalesce(nullif(v_elem->>'createdAt', '')::timestamptz, now()),
      now()
    )
    on conflict (id) do update set
      name = excluded.name,
      group_name = excluded.group_name,
      icon_key = excluded.icon_key,
      level_label = excluded.level_label,
      description = excluded.description,
      order_index = excluded.order_index,
      published = excluded.published,
      updated_at = excluded.updated_at;
  end loop;
end;
$$;

-- 10. Learning interests.
create or replace function public.sync_learning_interests_section(
  p_profile_id uuid,
  p_items jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_incoming_ids uuid[];
  v_elem jsonb;
  v_idx integer := 0;
  v_id uuid;
begin
  if p_profile_id is null then
    raise exception 'Invalid or unknown profile_id.'
      using errcode = 'foreign_key_violation';
  end if;
  perform 1 from public.profiles where id = p_profile_id for update;
  if not found then
    raise exception 'Invalid or unknown profile_id.'
      using errcode = 'foreign_key_violation';
  end if;

  v_incoming_ids := public.portfolio_sync_ids(p_items, 'Learning interests');

  if exists (
    select 1 from public.learning_interests
     where id = any(v_incoming_ids)
       and profile_id is distinct from p_profile_id
  ) then
    raise exception 'One or more learning interest IDs belong to another profile.'
      using errcode = 'check_violation';
  end if;

  delete from public.learning_interests
   where profile_id = p_profile_id
     and not (id = any(v_incoming_ids));

  for v_elem in
    select e.item from jsonb_array_elements(p_items) as e(item)
  loop
    v_idx := v_idx + 1;
    v_id := (v_elem->>'id')::uuid;
    insert into public.learning_interests (
      id, profile_id, title, description, order_index, published,
      created_at, updated_at
    )
    values (
      v_id, p_profile_id,
      coalesce(v_elem->>'title', ''),
      coalesce(v_elem->>'description', ''),
      coalesce((v_elem->>'orderIndex')::integer, v_idx),
      coalesce((v_elem->>'published')::boolean, true),
      coalesce(nullif(v_elem->>'createdAt', '')::timestamptz, now()),
      now()
    )
    on conflict (id) do update set
      title = excluded.title,
      description = excluded.description,
      order_index = excluded.order_index,
      published = excluded.published,
      updated_at = excluded.updated_at;
  end loop;
end;
$$;

-- 11. Restrict RPC execution to the backend's service_role client.
revoke all on function public.portfolio_sync_ids(jsonb, text)
  from public, anon, authenticated;
grant execute on function public.portfolio_sync_ids(jsonb, text)
  to service_role;

revoke all on function public.ensure_singleton_portfolio(
  text, text, text, text, text, jsonb, text, text, text, jsonb,
  text, text, text, text, text
) from public, anon, authenticated;
grant execute on function public.ensure_singleton_portfolio(
  text, text, text, text, text, jsonb, text, text, text, jsonb,
  text, text, text, text, text
) to service_role;

revoke all on function public.sync_projects_section(uuid, jsonb)
  from public, anon, authenticated;
grant execute on function public.sync_projects_section(uuid, jsonb)
  to service_role;

revoke all on function public.sync_android_apps_section(uuid, jsonb)
  from public, anon, authenticated;
grant execute on function public.sync_android_apps_section(uuid, jsonb)
  to service_role;

revoke all on function public.sync_education_section(uuid, jsonb)
  from public, anon, authenticated;
grant execute on function public.sync_education_section(uuid, jsonb)
  to service_role;

revoke all on function public.sync_achievements_section(uuid, jsonb)
  from public, anon, authenticated;
grant execute on function public.sync_achievements_section(uuid, jsonb)
  to service_role;

revoke all on function public.sync_certifications_section(uuid, jsonb)
  from public, anon, authenticated;
grant execute on function public.sync_certifications_section(uuid, jsonb)
  to service_role;

revoke all on function public.sync_skills_section(uuid, jsonb)
  from public, anon, authenticated;
grant execute on function public.sync_skills_section(uuid, jsonb)
  to service_role;

revoke all on function public.sync_learning_interests_section(uuid, jsonb)
  from public, anon, authenticated;
grant execute on function public.sync_learning_interests_section(uuid, jsonb)
  to service_role;

-- ============================================================================
-- End migration.
-- ============================================================================
