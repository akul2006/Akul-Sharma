export type ThemeMode = 'dark' | 'light' | 'multicolor' | 'vibgyor';

export type VibgyorPresetId =
  | 'violet'
  | 'indigo'
  | 'blue'
  | 'green'
  | 'yellow'
  | 'orange'
  | 'red';

export type ContentStatus = 'draft' | 'published' | 'archived' | 'placeholder';

export type ProjectCategory =
  | 'Web Development'
  | 'Android Development'
  | 'AI-Powered Applications'
  | 'Experimental Projects';

export interface JourneyStage {
  id: string;
  stageLabel: string;
  title: string;
  description: string;
}

export interface ProfileData {
  displayName: string;
  primaryTagline: string;
  supportingTagline: string;
  roleLabel: string;
  shortIntroduction: string;
  biography: {
    homeIntroduction?: string;
    introduction: string;
    academicBackground: string;
    technologyInterests: string;
    developmentJourney: string;
    journeyStages?: JourneyStage[];
    problemSolvingMindset: string;
    currentLearningGoals: string;
    futureAmbitions: string;
  };
  location: string;
  profilePhotoUrl: string;
  profilePhotoAlt: string;
  updatedAt: string;
}

export interface HeroConfig {
  photoUrl: string;
  photoAlt: string;
  photoObjectPosition: 'center top' | 'center center' | 'center bottom' | 'left center' | 'right center';
  primaryCtaLabel: string;
  primaryCtaLink: string;
  secondaryCtaLabel: string;
  secondaryCtaLink: string;
  showPortrait: boolean;
  updatedAt: string;
}

export interface ProjectItem {
  id: string;
  slug: string;
  title: string;
  shortDescription: string;
  detailedDescription: string;
  coverImageUrl: string;
  screenshots: string[];
  techStack: string[];
  category: ProjectCategory;
  keyFeatures: string[];
  developmentChallenges: string[];
  githubUrl: string;
  liveDemoUrl: string;
  status: ContentStatus;
  featured: boolean;
  isPlaceholder: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AndroidAppItem {
  id: string;
  slug: string;
  name: string;
  iconUrl: string;
  shortIntroduction: string;
  detailedDescription: string;
  screenshots: string[];
  coreFeatures: string[];
  kotlinAndAndroidTech: string[];
  architectureInfo: string;
  aiCapabilities: string;
  developmentStory: string;
  githubUrl: string;
  apkDownloadUrl: string;
  demoVideoUrl: string;
  status: ContentStatus;
  featured: boolean;
  isPlaceholder: boolean;
  createdAt: string;
  updatedAt: string;
}

export type EducationLevel = 'university' | 'class12' | 'class10';

export interface EducationItem {
  id: string;
  degree: string;
  branch: string;
  institution: string;
  academicYear: string;
  cgpa: string;
  sgpa: string;
  isCurrent: boolean;
  notes: string;
  orderIndex: number;
  recordType?: EducationLevel;
  boardName?: string;
  passingYear?: string;
  marksObtained?: number | null;
  maxMarks?: number | null;
  percentage?: number | null;
}

export interface AchievementItem {
  id: string;
  title: string;
  category: 'Academic' | 'Hackathon' | 'Competition' | 'Technical' | 'Milestone';
  dateLabel: string;
  issuerOrContext: string;
  description: string;
  externalUrl?: string;
  mediaUrl?: string;
  featured?: boolean;
  isVerifiedInitial: boolean;
  status: ContentStatus;
  orderIndex: number;
}

export type CertificatePreviewStatus =
  | 'none'
  | 'link_image'
  | 'pdf_preview'
  | 'link_unverified'
  | 'preview_failed';

export interface CertificationItem {
  id: string;
  name: string;
  issuingOrganization: string;
  issueDate: string;
  credentialId: string;
  verificationUrl: string;
  certificateImageUrl: string;
  resolvedImageUrl?: string;
  pdfPreviewUrl?: string;
  previewStatus?: CertificatePreviewStatus;
  previewCheckedAt?: string;
  featured?: boolean;
  orderIndex?: number;
  status: ContentStatus;
}

export const STANDARD_SKILL_CATEGORIES = [
  'Programming Languages',
  'Web Development',
  'Android Development',
  'Databases',
  'AI and Machine Learning',
  'Tools and Platforms',
  'Other',
] as const;

export type SkillGroupName = string;

export interface SkillItem {
  id: string;
  name: string;
  group: SkillGroupName;
  iconKey: string;
  levelLabel?: string;
  description?: string;
  orderIndex: number;
  published: boolean;
}

export interface LearningInterestItem {
  id: string;
  title: string;
  description?: string;
  orderIndex: number;
  published: boolean;
}

export interface SocialLinks {
  linkedin: string;
  github: string;
  email: string;
  additionalLinks: Array<{
    id: string;
    label: string;
    url: string;
  }>;
}

export interface SectionHeadings {
  homeAboutEyebrow?: string;
  homeAboutHeading?: string;
  homeProjectsEyebrow?: string;
  homeProjectsHeading?: string;
  homeAndroidLabHeading?: string;
  homeAchievementEyebrow?: string;
  homeContactEyebrow?: string;
  homeContactHeading?: string;
  aboutEducationHeading?: string;
  aboutJourneyHeading?: string;
  aboutApproachHeading?: string;
  aboutInterestsHeading?: string;
  aboutExploringHeading?: string;
  aboutTechStackHeading?: string;
  projectsPageHeading?: string;
  projectsOverviewHeading?: string;
  androidLabPageHeading?: string;
  androidLabCatalogHeading?: string;
  achievementsPageHeading?: string;
  achievementsSectionHeading?: string;
  certificationsSectionHeading?: string;
  otherCertificationsHeading?: string;
  contactPageHeading?: string;
  contactChannelsHeading?: string;
}

export interface SiteSettings {
  siteTitle: string;
  tagline: string;
  metaDescription: string;
  canonicalDomainNote: string;
  defaultTheme: ThemeMode;
  vibgyorPreset: VibgyorPresetId;
  showAndroidLabInNav: boolean;
  showCertificationsSection: boolean;
  contactFormNote: string;
  sectionHeadings?: SectionHeadings;
  updatedAt: string;
}

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
  prototypeCaptured: boolean;
}

export interface PortfolioState {
  profile: ProfileData;
  hero: HeroConfig;
  projects: ProjectItem[];
  androidApps: AndroidAppItem[];
  education: EducationItem[];
  achievements: AchievementItem[];
  certifications: CertificationItem[];
  skills: SkillItem[];
  learningInterests: LearningInterestItem[];
  socialLinks: SocialLinks;
  siteSettings: SiteSettings;
}

export interface AdminPortfolioPayload extends PortfolioState {
  inquiries: ContactInquiry[];
  persistenceMode: 'prototype-local' | 'supabase';
}
