-- Additive migration for Portfolio Website improvements:
--   1. Editable section headings stored on site_settings (section_headings jsonb).
--   2. 10th and 12th board examination fields on education.
--   3. Certificate verification link preview and PDF fallback metadata on certifications.
--
-- Safety: Additive only. Preserves all existing records, constraints, RLS, and auth.

begin;

-- 1. site_settings: editable section headings
alter table public.site_settings
  add column if not exists section_headings jsonb not null default '{}'::jsonb;

-- 2. education: 10th & 12th board examination fields
alter table public.education
  add column if not exists record_type text not null default 'university',
  add column if not exists board_name text not null default '',
  add column if not exists passing_year text not null default '',
  add column if not exists marks_obtained numeric,
  add column if not exists max_marks numeric,
  add column if not exists percentage numeric;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'education_record_type_check'
      and conrelid = 'public.education'::regclass
  ) then
    alter table public.education
      add constraint education_record_type_check
      check (record_type in ('university', 'class12', 'class10'));
  end if;
end $$;

-- 3. certifications: resolved link image & PDF first-page preview fallback metadata
alter table public.certifications
  add column if not exists resolved_image_url text not null default '',
  add column if not exists pdf_preview_url text not null default '',
  add column if not exists preview_status text not null default 'none',
  add column if not exists preview_checked_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'certifications_preview_status_check'
      and conrelid = 'public.certifications'::regclass
  ) then
    alter table public.certifications
      add constraint certifications_preview_status_check
      check (preview_status in ('none', 'link_image', 'pdf_preview', 'link_unverified', 'preview_failed'));
  end if;
end $$;

-- 4. Update sync_education_section to persist board fields alongside existing university fields.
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
      is_current, notes, order_index, record_type, board_name, passing_year,
      marks_obtained, max_marks, percentage, created_at, updated_at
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
      coalesce(nullif(v_elem->>'recordType', ''), 'university'),
      coalesce(v_elem->>'boardName', ''),
      coalesce(v_elem->>'passingYear', ''),
      nullif(v_elem->>'marksObtained', '')::numeric,
      nullif(v_elem->>'maxMarks', '')::numeric,
      nullif(v_elem->>'percentage', '')::numeric,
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
      record_type = excluded.record_type,
      board_name = excluded.board_name,
      passing_year = excluded.passing_year,
      marks_obtained = excluded.marks_obtained,
      max_marks = excluded.max_marks,
      percentage = excluded.percentage,
      updated_at = excluded.updated_at;
  end loop;
end;
$$;

-- 5. Update sync_certifications_section to persist certificate preview fields.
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
      verification_url, certificate_image_url, resolved_image_url, pdf_preview_url,
      preview_status, preview_checked_at, featured, order_index, status,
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
      coalesce(v_elem->>'resolvedImageUrl', ''),
      coalesce(v_elem->>'pdfPreviewUrl', ''),
      coalesce(nullif(v_elem->>'previewStatus', ''), 'none'),
      nullif(v_elem->>'previewCheckedAt', '')::timestamptz,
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
      resolved_image_url = excluded.resolved_image_url,
      pdf_preview_url = excluded.pdf_preview_url,
      preview_status = excluded.preview_status,
      preview_checked_at = excluded.preview_checked_at,
      featured = excluded.featured,
      order_index = excluded.order_index,
      status = excluded.status,
      updated_at = excluded.updated_at;
  end loop;
end;
$$;

commit;
