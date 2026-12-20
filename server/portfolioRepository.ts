import crypto from 'crypto';
import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import { INITIAL_PORTFOLIO } from '../src/data/initialPortfolio.ts';
import type {
  AchievementItem,
  AndroidAppItem,
  CertificationItem,
  ContactInquiry,
  EducationItem,
  HeroConfig,
  LearningInterestItem,
  PortfolioState,
  ProfileData,
  ProjectItem,
  SiteSettings,
  SkillItem,
  SocialLinks,
} from '../src/types/portfolio.ts';
import {
  getPublicPortfolio as filterPublicPortfolio,
  readDatabase,
  writeDatabase,
} from './store.ts';
import { getSupabaseAdminClient, isSupabaseConfigured } from './supabase.ts';
import {
  cleanupObsoletePortfolioAssets,
  createStorageService,
  type StorageService,
} from './storageService.ts';

export type PersistenceMode = 'prototype-local' | 'supabase';

export class RepositoryError extends Error {
  readonly statusCode: number;
  readonly pgCode?: string;

  constructor(message: string, statusCode = 500, pgCode?: string) {
    super(message);
    this.name = 'RepositoryError';
    this.statusCode = statusCode;
    this.pgCode = pgCode;
  }
}

export interface SectionUpdateResult<K extends keyof PortfolioState> {
  data: PortfolioState[K];
  publicPortfolio: PortfolioState;
}

export interface AdminPortfolioData {
  portfolio: PortfolioState;
  inquiries: ContactInquiry[];
}

export interface PortfolioRepository {
  readonly mode: PersistenceMode;
  getPublicPortfolio(): Promise<PortfolioState>;
  getAdminPortfolio(): Promise<AdminPortfolioData>;
  updateSection<K extends keyof PortfolioState>(
    section: K,
    data: PortfolioState[K]
  ): Promise<SectionUpdateResult<K>>;
  addContactInquiry(inquiry: ContactInquiry): Promise<void>;
  deleteInquiry(id: string): Promise<void>;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

/**
 * Ensures any record ID sent to PostgreSQL is a valid UUID.
 * Existing valid UUIDs are preserved; legacy non-UUID string IDs are
 * deterministically mapped to a stable RFC 4122 v4-formatted UUID.
 */
export function toStableUuid(rawId: unknown, namespace: string): string {
  if (typeof rawId === 'string') {
    const trimmed = rawId.trim();
    if (isValidUuid(trimmed)) {
      return trimmed.toLowerCase();
    }
    if (trimmed.length > 0) {
      const hash = crypto.createHash('sha256').update(`${namespace}:${trimmed}`).digest();
      hash[6] = (hash[6] & 0x0f) | 0x40;
      hash[8] = (hash[8] & 0x3f) | 0x80;
      const hex = hash.subarray(0, 16).toString('hex');
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
    }
  }
  return crypto.randomUUID();
}

function mapSupabaseError(context: string, error: PostgrestError): RepositoryError {
  const code = error.code;
  if (code === '23505') {
    return new RepositoryError(`${context}: duplicate value violates a unique constraint.`, 409, code);
  }
  if (code === '23514' || code === '22023' || code === '22P02' || code === '23502') {
    return new RepositoryError(error.message || `${context}: invalid data.`, 400, code);
  }
  return new RepositoryError(`${context} failed: ${error.message}`, 500, code);
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

export class LocalJsonRepository implements PortfolioRepository {
  readonly mode: PersistenceMode = 'prototype-local';

  async getPublicPortfolio(): Promise<PortfolioState> {
    const db = readDatabase();
    return filterPublicPortfolio(db.portfolio);
  }

  async getAdminPortfolio(): Promise<AdminPortfolioData> {
    const db = readDatabase();
    return {
      portfolio: db.portfolio,
      inquiries: db.inquiries,
    };
  }

  async updateSection<K extends keyof PortfolioState>(
    section: K,
    data: PortfolioState[K]
  ): Promise<SectionUpdateResult<K>> {
    const db = readDatabase();
    const nextPortfolio: PortfolioState = {
      ...db.portfolio,
      [section]: data,
    };
    db.portfolio = nextPortfolio;
    writeDatabase(db);
    return {
      data: db.portfolio[section],
      publicPortfolio: filterPublicPortfolio(db.portfolio),
    };
  }

  async addContactInquiry(inquiry: ContactInquiry): Promise<void> {
    const db = readDatabase();
    db.inquiries.unshift(inquiry);
    db.inquiries = db.inquiries.slice(0, 100);
    writeDatabase(db);
  }

  async deleteInquiry(id: string): Promise<void> {
    const db = readDatabase();
    db.inquiries = db.inquiries.filter((inq) => inq.id !== id);
    writeDatabase(db);
  }
}

interface ProfileRow {
  id: string;
  display_name: string;
  primary_tagline: string;
  supporting_tagline: string;
  role_label: string;
  short_introduction: string;
  biography: Partial<ProfileData['biography']> | null;
  location: string;
  profile_photo_url: string;
  profile_photo_alt: string;
  hero_config: Partial<HeroConfig> | null;
  updated_at: string;
}

interface ProjectRow {
  id: string;
  slug: string;
  title: string;
  short_description: string;
  detailed_description: string;
  cover_image_url: string;
  screenshots: unknown;
  tech_stack: unknown;
  category: ProjectItem['category'];
  key_features: unknown;
  development_challenges: unknown;
  github_url: string;
  live_demo_url: string;
  status: ProjectItem['status'];
  featured: boolean;
  is_placeholder: boolean;
  created_at: string;
  updated_at: string;
}

interface AndroidAppRow {
  id: string;
  slug: string;
  name: string;
  icon_url: string;
  short_introduction: string;
  detailed_description: string;
  screenshots: unknown;
  core_features: unknown;
  kotlin_and_android_tech: unknown;
  architecture_info: string;
  ai_capabilities: string;
  development_story: string;
  github_url: string;
  apk_download_url: string;
  demo_video_url: string;
  status: AndroidAppItem['status'];
  featured: boolean;
  is_placeholder: boolean;
  created_at: string;
  updated_at: string;
}

interface EducationRow {
  id: string;
  degree: string;
  branch: string;
  institution: string;
  academic_year: string;
  cgpa: string;
  sgpa: string;
  is_current: boolean;
  notes: string;
  order_index: number;
  record_type?: EducationItem['recordType'] | null;
  board_name?: string | null;
  passing_year?: string | null;
  marks_obtained?: number | string | null;
  max_marks?: number | string | null;
  percentage?: number | string | null;
}

interface AchievementRow {
  id: string;
  title: string;
  category: AchievementItem['category'];
  date_label: string;
  issuer_or_context: string;
  description: string;
  external_url: string;
  media_url: string;
  featured: boolean;
  is_verified_initial: boolean;
  status: AchievementItem['status'];
  order_index: number;
}

interface CertificationRow {
  id: string;
  name: string;
  issuing_organization: string;
  issue_date: string;
  credential_id: string;
  verification_url: string;
  certificate_image_url: string;
  resolved_image_url?: string | null;
  pdf_preview_url?: string | null;
  preview_status?: CertificationItem['previewStatus'] | null;
  preview_checked_at?: string | null;
  featured: boolean;
  order_index: number;
  status: CertificationItem['status'];
}

interface SkillRow {
  id: string;
  name: string;
  group_name: string;
  icon_key: string;
  level_label: string;
  description: string;
  order_index: number;
  published: boolean;
}

interface LearningInterestRow {
  id: string;
  title: string;
  description: string;
  order_index: number;
  published: boolean;
}

interface SocialLinksRow {
  linkedin: string;
  github: string;
  email: string;
  additional_links: SocialLinks['additionalLinks'] | null;
}

interface SiteSettingsRow {
  site_title: string;
  tagline: string;
  meta_description: string;
  canonical_domain_note: string;
  default_theme: SiteSettings['defaultTheme'];
  vibgyor_preset: SiteSettings['vibgyorPreset'];
  show_android_lab_in_nav: boolean;
  show_certifications_section: boolean;
  contact_form_note: string;
  section_headings?: SiteSettings['sectionHeadings'] | null;
  updated_at: string;
}

interface ContactInquiryRow {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  created_at: string;
}

export class SupabaseRepository implements PortfolioRepository {
  readonly mode: PersistenceMode = 'supabase';
  private readonly client: SupabaseClient;
  private readonly storageService: StorageService;
  private cachedProfileId: string | null = null;
  private initPromise: Promise<string> | null = null;

  constructor(
    client: SupabaseClient = getSupabaseAdminClient(),
    storageService: StorageService = createStorageService()
  ) {
    this.client = client;
    this.storageService = storageService;
  }

  private async ensureProfileId(): Promise<string> {
    if (this.cachedProfileId) {
      return this.cachedProfileId;
    }
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = (async () => {
      const { data, error } = await this.client.rpc('ensure_singleton_portfolio', {
        p_display_name: INITIAL_PORTFOLIO.profile.displayName,
        p_primary_tagline: INITIAL_PORTFOLIO.profile.primaryTagline,
        p_supporting_tagline: INITIAL_PORTFOLIO.profile.supportingTagline,
        p_role_label: INITIAL_PORTFOLIO.profile.roleLabel,
        p_short_introduction: INITIAL_PORTFOLIO.profile.shortIntroduction,
        p_biography: INITIAL_PORTFOLIO.profile.biography,
        p_location: INITIAL_PORTFOLIO.profile.location,
        p_profile_photo_url: INITIAL_PORTFOLIO.profile.profilePhotoUrl,
        p_profile_photo_alt: INITIAL_PORTFOLIO.profile.profilePhotoAlt,
        p_hero_config: INITIAL_PORTFOLIO.hero,
        p_site_title: INITIAL_PORTFOLIO.siteSettings.siteTitle,
        p_tagline: INITIAL_PORTFOLIO.siteSettings.tagline,
        p_meta_description: INITIAL_PORTFOLIO.siteSettings.metaDescription,
        p_default_theme: INITIAL_PORTFOLIO.siteSettings.defaultTheme,
        p_vibgyor_preset: INITIAL_PORTFOLIO.siteSettings.vibgyorPreset,
      });

      if (error) {
        throw mapSupabaseError('Singleton profile bootstrap', error);
      }
      if (typeof data !== 'string' || !isValidUuid(data)) {
        throw new RepositoryError('Singleton profile bootstrap returned an invalid profile ID.', 500);
      }

      this.cachedProfileId = data;
      return data;
    })();

    try {
      return await this.initPromise;
    } finally {
      this.initPromise = null;
    }
  }

  private async fetchFullPortfolio(profileId: string): Promise<PortfolioState> {
    const [
      profileRes,
      projectsRes,
      appsRes,
      educationRes,
      achievementsRes,
      certificationsRes,
      skillsRes,
      interestsRes,
      socialRes,
      settingsRes,
    ] = await Promise.all([
      this.client.from('profiles').select('*').eq('id', profileId).single(),
      this.client.from('projects').select('*').eq('profile_id', profileId).order('created_at', { ascending: true }),
      this.client.from('android_apps').select('*').eq('profile_id', profileId).order('created_at', { ascending: true }),
      this.client.from('education').select('*').eq('profile_id', profileId).order('order_index', { ascending: true }),
      this.client.from('achievements').select('*').eq('profile_id', profileId).order('order_index', { ascending: true }),
      this.client.from('certifications').select('*').eq('profile_id', profileId).order('order_index', { ascending: true }),
      this.client.from('skills').select('*').eq('profile_id', profileId).order('order_index', { ascending: true }),
      this.client.from('learning_interests').select('*').eq('profile_id', profileId).order('order_index', { ascending: true }),
      this.client.from('social_links').select('*').eq('profile_id', profileId).maybeSingle(),
      this.client.from('site_settings').select('*').eq('profile_id', profileId).maybeSingle(),
    ]);

    const checks: Array<[string, PostgrestError | null]> = [
      ['Load profile', profileRes.error],
      ['Load projects', projectsRes.error],
      ['Load android_apps', appsRes.error],
      ['Load education', educationRes.error],
      ['Load achievements', achievementsRes.error],
      ['Load certifications', certificationsRes.error],
      ['Load skills', skillsRes.error],
      ['Load learning_interests', interestsRes.error],
      ['Load social_links', socialRes.error],
      ['Load site_settings', settingsRes.error],
    ];
    for (const [label, err] of checks) {
      if (err) throw mapSupabaseError(label, err);
    }

    const pRow = profileRes.data as ProfileRow;
    const rawBio = pRow.biography ?? {};
    const rawHero = pRow.hero_config ?? {};
    const sRow = socialRes.data as SocialLinksRow | null;
    const cfgRow = settingsRes.data as SiteSettingsRow | null;

    const profile: ProfileData = {
      displayName: pRow.display_name,
      primaryTagline: pRow.primary_tagline,
      supportingTagline: pRow.supporting_tagline,
      roleLabel: pRow.role_label ?? '',
      shortIntroduction: pRow.short_introduction ?? '',
      biography: {
        homeIntroduction: rawBio.homeIntroduction ?? '',
        introduction: rawBio.introduction ?? '',
        academicBackground: rawBio.academicBackground ?? '',
        technologyInterests: rawBio.technologyInterests ?? '',
        developmentJourney: rawBio.developmentJourney ?? '',
        journeyStages: Array.isArray(rawBio.journeyStages) ? rawBio.journeyStages : [],
        problemSolvingMindset: rawBio.problemSolvingMindset ?? '',
        currentLearningGoals: rawBio.currentLearningGoals ?? '',
        futureAmbitions: rawBio.futureAmbitions ?? '',
      },
      location: pRow.location ?? '',
      profilePhotoUrl: pRow.profile_photo_url ?? '',
      profilePhotoAlt: pRow.profile_photo_alt ?? '',
      updatedAt: pRow.updated_at,
    };

    const hero: HeroConfig = {
      photoUrl: rawHero.photoUrl ?? INITIAL_PORTFOLIO.hero.photoUrl,
      photoAlt: rawHero.photoAlt ?? INITIAL_PORTFOLIO.hero.photoAlt,
      photoObjectPosition: rawHero.photoObjectPosition ?? INITIAL_PORTFOLIO.hero.photoObjectPosition,
      primaryCtaLabel: rawHero.primaryCtaLabel ?? INITIAL_PORTFOLIO.hero.primaryCtaLabel,
      primaryCtaLink: rawHero.primaryCtaLink ?? INITIAL_PORTFOLIO.hero.primaryCtaLink,
      secondaryCtaLabel: rawHero.secondaryCtaLabel ?? INITIAL_PORTFOLIO.hero.secondaryCtaLabel,
      secondaryCtaLink: rawHero.secondaryCtaLink ?? INITIAL_PORTFOLIO.hero.secondaryCtaLink,
      showPortrait: typeof rawHero.showPortrait === 'boolean' ? rawHero.showPortrait : INITIAL_PORTFOLIO.hero.showPortrait,
      updatedAt: rawHero.updatedAt ?? pRow.updated_at,
    };

    const projects: ProjectItem[] = ((projectsRes.data ?? []) as ProjectRow[]).map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      shortDescription: row.short_description,
      detailedDescription: row.detailed_description ?? '',
      coverImageUrl: row.cover_image_url ?? '',
      screenshots: asStringArray(row.screenshots),
      techStack: asStringArray(row.tech_stack),
      category: row.category,
      keyFeatures: asStringArray(row.key_features),
      developmentChallenges: asStringArray(row.development_challenges),
      githubUrl: row.github_url ?? '',
      liveDemoUrl: row.live_demo_url ?? '',
      status: row.status,
      featured: Boolean(row.featured),
      isPlaceholder: Boolean(row.is_placeholder),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    const androidApps: AndroidAppItem[] = ((appsRes.data ?? []) as AndroidAppRow[]).map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      iconUrl: row.icon_url ?? '',
      shortIntroduction: row.short_introduction,
      detailedDescription: row.detailed_description ?? '',
      screenshots: asStringArray(row.screenshots),
      coreFeatures: asStringArray(row.core_features),
      kotlinAndAndroidTech: asStringArray(row.kotlin_and_android_tech),
      architectureInfo: row.architecture_info ?? '',
      aiCapabilities: row.ai_capabilities ?? '',
      developmentStory: row.development_story ?? '',
      githubUrl: row.github_url ?? '',
      apkDownloadUrl: row.apk_download_url ?? '',
      demoVideoUrl: row.demo_video_url ?? '',
      status: row.status,
      featured: Boolean(row.featured),
      isPlaceholder: Boolean(row.is_placeholder),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    const toNullableNum = (val: number | string | null | undefined): number | null => {
      if (val === null || val === undefined || val === '') return null;
      const n = Number(val);
      return Number.isFinite(n) ? n : null;
    };

    const education: EducationItem[] = ((educationRes.data ?? []) as EducationRow[]).map((row) => ({
      id: row.id,
      degree: row.degree,
      branch: row.branch,
      institution: row.institution ?? '',
      academicYear: row.academic_year ?? '',
      cgpa: row.cgpa ?? '',
      sgpa: row.sgpa ?? '',
      isCurrent: Boolean(row.is_current),
      notes: row.notes ?? '',
      orderIndex: row.order_index,
      recordType: row.record_type ?? 'university',
      boardName: row.board_name ?? '',
      passingYear: row.passing_year ?? '',
      marksObtained: toNullableNum(row.marks_obtained),
      maxMarks: toNullableNum(row.max_marks),
      percentage: toNullableNum(row.percentage),
    }));

    const achievements: AchievementItem[] = ((achievementsRes.data ?? []) as AchievementRow[]).map((row) => ({
      id: row.id,
      title: row.title,
      category: row.category,
      dateLabel: row.date_label ?? '',
      issuerOrContext: row.issuer_or_context ?? '',
      description: row.description ?? '',
      externalUrl: row.external_url ?? '',
      mediaUrl: row.media_url ?? '',
      featured: Boolean(row.featured),
      isVerifiedInitial: Boolean(row.is_verified_initial),
      status: row.status,
      orderIndex: row.order_index,
    }));

    const certifications: CertificationItem[] = ((certificationsRes.data ?? []) as CertificationRow[]).map((row) => ({
      id: row.id,
      name: row.name,
      issuingOrganization: row.issuing_organization,
      issueDate: row.issue_date ?? '',
      credentialId: row.credential_id ?? '',
      verificationUrl: row.verification_url ?? '',
      certificateImageUrl: row.certificate_image_url ?? '',
      resolvedImageUrl: row.resolved_image_url ?? '',
      pdfPreviewUrl: row.pdf_preview_url ?? '',
      previewStatus: row.preview_status ?? 'none',
      previewCheckedAt: row.preview_checked_at ?? undefined,
      featured: Boolean(row.featured),
      orderIndex: row.order_index,
      status: row.status,
    }));

    const skills: SkillItem[] = ((skillsRes.data ?? []) as SkillRow[]).map((row) => ({
      id: row.id,
      name: row.name,
      group: row.group_name,
      iconKey: row.icon_key ?? 'code',
      levelLabel: row.level_label ?? '',
      description: row.description ?? '',
      orderIndex: row.order_index,
      published: Boolean(row.published),
    }));

    const learningInterests: LearningInterestItem[] = ((interestsRes.data ?? []) as LearningInterestRow[]).map(
      (row) => ({
        id: row.id,
        title: row.title,
        description: row.description ?? '',
        orderIndex: row.order_index,
        published: Boolean(row.published),
      })
    );

    const socialLinks: SocialLinks = sRow
      ? {
          linkedin: sRow.linkedin ?? '',
          github: sRow.github ?? '',
          email: sRow.email ?? '',
          additionalLinks: Array.isArray(sRow.additional_links) ? sRow.additional_links : [],
        }
      : structuredClone(INITIAL_PORTFOLIO.socialLinks);

    const siteSettings: SiteSettings = cfgRow
      ? {
          siteTitle: cfgRow.site_title,
          tagline: cfgRow.tagline,
          metaDescription: cfgRow.meta_description ?? '',
          canonicalDomainNote: cfgRow.canonical_domain_note ?? '',
          defaultTheme: cfgRow.default_theme,
          vibgyorPreset: cfgRow.vibgyor_preset,
          showAndroidLabInNav: Boolean(cfgRow.show_android_lab_in_nav),
          showCertificationsSection: Boolean(cfgRow.show_certifications_section),
          contactFormNote: cfgRow.contact_form_note ?? '',
          sectionHeadings:
            cfgRow.section_headings && typeof cfgRow.section_headings === 'object'
              ? cfgRow.section_headings
              : {},
          updatedAt: cfgRow.updated_at,
        }
      : structuredClone(INITIAL_PORTFOLIO.siteSettings);

    return {
      profile,
      hero,
      projects,
      androidApps,
      education,
      achievements,
      certifications,
      skills,
      learningInterests,
      socialLinks,
      siteSettings,
    };
  }

  async getPublicPortfolio(): Promise<PortfolioState> {
    const profileId = await this.ensureProfileId();
    const portfolio = await this.fetchFullPortfolio(profileId);
    return filterPublicPortfolio(portfolio);
  }

  async getAdminPortfolio(): Promise<AdminPortfolioData> {
    const profileId = await this.ensureProfileId();
    const [portfolio, inquiriesRes] = await Promise.all([
      this.fetchFullPortfolio(profileId),
      this.client
        .from('contact_inquiries')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100),
    ]);

    if (inquiriesRes.error) {
      throw mapSupabaseError('Load contact inquiries', inquiriesRes.error);
    }

    const inquiries: ContactInquiry[] = ((inquiriesRes.data ?? []) as ContactInquiryRow[]).map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      subject: row.subject ?? '',
      message: row.message,
      createdAt: row.created_at,
      prototypeCaptured: false,
    }));

    return { portfolio, inquiries };
  }

  async updateSection<K extends keyof PortfolioState>(
    section: K,
    data: PortfolioState[K]
  ): Promise<SectionUpdateResult<K>> {
    const profileId = await this.ensureProfileId();
    const shouldTrackMedia =
      section !== 'education' &&
      section !== 'skills' &&
      section !== 'learningInterests' &&
      section !== 'socialLinks' &&
      section !== 'siteSettings';
    const previousPortfolio = shouldTrackMedia
      ? await this.fetchFullPortfolio(profileId)
      : null;
    const nowIso = new Date().toISOString();

    if (section === 'profile') {
      const p = data as ProfileData;
      const { error } = await this.client
        .from('profiles')
        .update({
          display_name: p.displayName,
          primary_tagline: p.primaryTagline,
          supporting_tagline: p.supportingTagline,
          role_label: p.roleLabel,
          short_introduction: p.shortIntroduction,
          biography: p.biography,
          location: p.location,
          profile_photo_url: p.profilePhotoUrl,
          profile_photo_alt: p.profilePhotoAlt,
          updated_at: nowIso,
        })
        .eq('id', profileId);
      if (error) throw mapSupabaseError('Update profile', error);
    } else if (section === 'hero') {
      const h = data as HeroConfig;
      const { error } = await this.client
        .from('profiles')
        .update({
          hero_config: { ...h, updatedAt: nowIso },
          updated_at: nowIso,
        })
        .eq('id', profileId);
      if (error) throw mapSupabaseError('Update hero', error);
    } else if (section === 'socialLinks') {
      const s = data as SocialLinks;
      const { error } = await this.client
        .from('social_links')
        .upsert(
          {
            profile_id: profileId,
            linkedin: s.linkedin,
            github: s.github,
            email: s.email,
            additional_links: s.additionalLinks,
            updated_at: nowIso,
          },
          { onConflict: 'profile_id' }
        );
      if (error) throw mapSupabaseError('Update social links', error);
    } else if (section === 'siteSettings') {
      const cfg = data as SiteSettings;
      const { error } = await this.client
        .from('site_settings')
        .upsert(
          {
            profile_id: profileId,
            site_title: cfg.siteTitle,
            tagline: cfg.tagline,
            meta_description: cfg.metaDescription,
            canonical_domain_note: cfg.canonicalDomainNote,
            default_theme: cfg.defaultTheme,
            vibgyor_preset: cfg.vibgyorPreset,
            show_android_lab_in_nav: cfg.showAndroidLabInNav,
            show_certifications_section: cfg.showCertificationsSection,
            contact_form_note: cfg.contactFormNote,
            section_headings: cfg.sectionHeadings ?? {},
            updated_at: nowIso,
          },
          { onConflict: 'profile_id' }
        );
      if (error) throw mapSupabaseError('Update site settings', error);
    } else {
      const rpcMap: Record<
        'projects' | 'androidApps' | 'education' | 'achievements' | 'certifications' | 'skills' | 'learningInterests',
        string
      > = {
        projects: 'sync_projects_section',
        androidApps: 'sync_android_apps_section',
        education: 'sync_education_section',
        achievements: 'sync_achievements_section',
        certifications: 'sync_certifications_section',
        skills: 'sync_skills_section',
        learningInterests: 'sync_learning_interests_section',
      };

      const rpcName = rpcMap[section as keyof typeof rpcMap];
      if (!rpcName) {
        throw new RepositoryError(`Unsupported portfolio section: ${String(section)}`, 400);
      }

      const items = (data as Array<{ id?: string }>).map((item) => ({
        ...item,
        id: toStableUuid(item.id, String(section)),
      }));

      const { error } = await this.client.rpc(rpcName, {
        p_profile_id: profileId,
        p_items: items,
      });
      if (error) throw mapSupabaseError(`Sync ${String(section)}`, error);
    }

    const freshPortfolio = await this.fetchFullPortfolio(profileId);
    if (previousPortfolio) {
      await cleanupObsoletePortfolioAssets(
        previousPortfolio,
        freshPortfolio,
        this.storageService
      );
    }
    return {
      data: freshPortfolio[section],
      publicPortfolio: filterPublicPortfolio(freshPortfolio),
    };
  }

  async addContactInquiry(inquiry: ContactInquiry): Promise<void> {
    const { error } = await this.client.from('contact_inquiries').insert({
      id: toStableUuid(inquiry.id, 'contact_inquiries'),
      name: inquiry.name,
      email: inquiry.email,
      subject: inquiry.subject,
      message: inquiry.message,
      created_at: inquiry.createdAt,
    });
    if (error) throw mapSupabaseError('Insert contact inquiry', error);
  }

  async deleteInquiry(id: string): Promise<void> {
    if (!isValidUuid(id)) {
      throw new RepositoryError('Invalid inquiry ID.', 400);
    }
    const { error } = await this.client.from('contact_inquiries').delete().eq('id', id.trim());
    if (error) throw mapSupabaseError('Delete contact inquiry', error);
  }
}

export function createPortfolioRepository(
  storageService?: StorageService
): PortfolioRepository {
  if (isSupabaseConfigured()) {
    return new SupabaseRepository(getSupabaseAdminClient(), storageService);
  }
  return new LocalJsonRepository();
}
