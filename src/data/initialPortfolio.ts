import type {
  JourneyStage,
  LearningInterestItem,
  PortfolioState,
  SectionHeadings,
  SkillItem,
} from '../types/portfolio.ts';

export const DEFAULT_SECTION_HEADINGS: Required<SectionHeadings> = {
  homeAboutEyebrow: '01. Identity & Direction',
  homeAboutHeading: 'Grounded in fundamentals, oriented toward building.',
  homeProjectsEyebrow: '02. Selected Work',
  homeProjectsHeading: 'Engineering & Product Projects',
  homeAndroidLabHeading: 'ANDROID DEVELOPMENT LAB',
  homeAchievementEyebrow: 'Verified Achievement',
  homeContactEyebrow: 'Collaboration & Opportunities',
  homeContactHeading: 'Open to engineering discussions, collaborations, and builder conversations.',
  aboutEducationHeading: 'Academic Foundation',
  aboutJourneyHeading: 'Development Journey',
  aboutApproachHeading: 'How I Approach Work',
  aboutInterestsHeading: 'Interests & Future Path',
  aboutExploringHeading: 'Currently Exploring',
  aboutTechStackHeading: 'Technology Stack',
  projectsPageHeading: 'Software & Engineering Showcase',
  projectsOverviewHeading: 'Project Overview',
  androidLabPageHeading: 'ANDROID DEVELOPMENT LAB',
  androidLabCatalogHeading: 'Android Application Catalog',
  achievementsPageHeading: 'Achievements & Certifications',
  achievementsSectionHeading: 'Achievements',
  certificationsSectionHeading: 'Featured Certifications',
  otherCertificationsHeading: 'Other Certifications',
  contactPageHeading: 'Start a Conversation',
  contactChannelsHeading: 'Verified Channels',
};

const INITIAL_TIMESTAMP = '1970-01-01T00:00:00.000Z';

export const DEFAULT_JOURNEY_STAGES: JourneyStage[] = [];

export const DEFAULT_SKILLS: SkillItem[] = [];

export const DEFAULT_LEARNING_INTERESTS: LearningInterestItem[] = [];

export const INITIAL_PORTFOLIO: PortfolioState = {
  profile: {
    displayName: 'Akul Sharma',
    primaryTagline: 'Building Ideas Into Reality',
    supportingTagline: 'BTech Computer Technology · Software & Android Development',
    roleLabel: '',
    shortIntroduction:
      'Personal digital identity, software engineering portfolio, and Android Development Lab of Akul Sharma — BTech Computer Technology.',
    biography: {
      homeIntroduction: '',
      introduction: '',
      academicBackground: '',
      technologyInterests: '',
      developmentJourney: '',
      journeyStages: DEFAULT_JOURNEY_STAGES,
      problemSolvingMindset: '',
      currentLearningGoals: '',
      futureAmbitions: '',
    },
    location: '',
    profilePhotoUrl: '',
    profilePhotoAlt: 'Akul Sharma portrait',
    updatedAt: INITIAL_TIMESTAMP,
  },
  hero: {
    photoUrl: '',
    photoAlt: 'Akul Sharma portrait',
    photoObjectPosition: 'center top',
    primaryCtaLabel: 'Explore My Work',
    primaryCtaLink: '/projects',
    secondaryCtaLabel: 'Discover My Journey',
    secondaryCtaLink: '/about',
    showPortrait: true,
    updatedAt: INITIAL_TIMESTAMP,
  },
  projects: [],
  androidApps: [],
  education: [],
  achievements: [],
  certifications: [],
  skills: DEFAULT_SKILLS,
  learningInterests: DEFAULT_LEARNING_INTERESTS,
  socialLinks: {
    linkedin: '',
    github: '',
    email: '',
    additionalLinks: [],
  },
  siteSettings: {
    siteTitle: 'Akul Sharma — Building Ideas Into Reality',
    tagline: 'Building Ideas Into Reality',
    metaDescription:
      'Personal digital identity, software engineering portfolio, and Android Development Lab of Akul Sharma — BTech Computer Technology.',
    canonicalDomainNote: '',
    defaultTheme: 'light',
    vibgyorPreset: 'blue',
    showAndroidLabInNav: true,
    showCertificationsSection: true,
    contactFormNote: '',
    sectionHeadings: { ...DEFAULT_SECTION_HEADINGS },
    updatedAt: INITIAL_TIMESTAMP,
  },
};
