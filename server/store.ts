import fs from 'fs';
import path from 'path';
import {
  DEFAULT_JOURNEY_STAGES,
  DEFAULT_LEARNING_INTERESTS,
  DEFAULT_SKILLS,
  INITIAL_PORTFOLIO,
} from '../src/data/initialPortfolio.ts';
import type { ContactInquiry, PortfolioState } from '../src/types/portfolio.ts';

export interface AdminSecurityRecord {
  totpEnabled: boolean;
  totpSecretEnc: string | null;
  recoveryCodeHashes: string[];
  failedAttempts: number;
  lockedUntil: string | null;
  revokedJtis: Array<{ jti: string; exp: number }>;
}

export interface StoredDatabase {
  portfolio: PortfolioState;
  inquiries: ContactInquiry[];
  adminCredentialHash: string | null;
  certificationsInitialized?: boolean;
  adminSecurity?: AdminSecurityRecord;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'portfolio.json');
export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

function cloneInitial(): StoredDatabase {
  return {
    portfolio: structuredClone(INITIAL_PORTFOLIO),
    inquiries: [],
    adminCredentialHash: null,
    certificationsInitialized: true,
  };
}

function normalizePortfolio(
  raw: PortfolioState,
  certificationsInitialized = true
): { portfolio: PortfolioState; didSeedCertifications: boolean } {
  const portfolio = structuredClone(raw);
  let didSeedCertifications = false;

  if ((portfolio.siteSettings.defaultTheme as string) === 'custom') {
    portfolio.siteSettings.defaultTheme = 'vibgyor';
  }
  if (!portfolio.siteSettings.vibgyorPreset) {
    portfolio.siteSettings.vibgyorPreset = 'blue';
  }

  // Upgrade untouched V1.0 placeholder university & About prose seamlessly
  const eduFirst = portfolio.education?.[0];
  if (
    eduFirst &&
    eduFirst.id === 'edu-btech-ct' &&
    eduFirst.institution === 'University (Details editable in Admin)'
  ) {
    eduFirst.degree = INITIAL_PORTFOLIO.education[0].degree;
    eduFirst.institution = INITIAL_PORTFOLIO.education[0].institution;
    eduFirst.notes = INITIAL_PORTFOLIO.education[0].notes;
  }

  if (portfolio.profile) {
    if (
      portfolio.profile.shortIntroduction ===
      'BTech Computer Technology student focused on thoughtful software engineering, modern Android development in Kotlin, and practical AI-assisted applications.'
    ) {
      portfolio.profile.shortIntroduction = INITIAL_PORTFOLIO.profile.shortIntroduction;
    }
  }

  if (portfolio.profile?.biography) {
    const bio = portfolio.profile.biography;
    if (bio.academicBackground.startsWith('Currently pursuing a Bachelor of Technology (BTech)')) {
      bio.academicBackground = INITIAL_PORTFOLIO.profile.biography.academicBackground;
    }
    if (bio.technologyInterests.startsWith('My technical interests sit at the intersection of native Android development')) {
      bio.technologyInterests = INITIAL_PORTFOLIO.profile.biography.technologyInterests;
    }
    if (
      bio.developmentJourney.startsWith('From winning First Prize at the university internal hackathon') ||
      bio.developmentJourney.includes('hands-on web and native Android building in Kotlin, iterative')
    ) {
      bio.developmentJourney = INITIAL_PORTFOLIO.profile.biography.developmentJourney;
    }
    if (
      bio.problemSolvingMindset.startsWith('I prefer understanding root constraints') ||
      bio.problemSolvingMindset.startsWith('When I run into a hard problem, I start by slowing down')
    ) {
      bio.problemSolvingMindset = INITIAL_PORTFOLIO.profile.biography.problemSolvingMindset;
    }
    if (bio.currentLearningGoals.startsWith('Deepening expertise in Jetpack Compose')) {
      bio.currentLearningGoals = INITIAL_PORTFOLIO.profile.biography.currentLearningGoals;
    }
    if (!Array.isArray(bio.journeyStages) || bio.journeyStages.length === 0) {
      bio.journeyStages = structuredClone(DEFAULT_JOURNEY_STAGES);
    } else {
      bio.journeyStages = bio.journeyStages.map((st) =>
        st.id === 'stage-3' &&
        st.description.includes('native Android development with Kotlin and Android Studio')
          ? structuredClone(DEFAULT_JOURNEY_STAGES[2])
          : st
      );
    }
  }

  // Normalize skills (upgrade legacy groups if untouched, ensure levelLabel, orderIndex & published)
  if (!Array.isArray(portfolio.skills) || portfolio.skills.length === 0) {
    portfolio.skills = structuredClone(DEFAULT_SKILLS);
  } else {
    const hasModernMetadata = portfolio.skills.some(
      (s) => typeof s.published === 'boolean' && typeof s.orderIndex === 'number'
    );
    if (!hasModernMetadata && portfolio.skills.some((s) => s.group === 'Backend Development' || s.group === 'Developer Tools')) {
      portfolio.skills = portfolio.skills.map((s, idx) => ({
        ...s,
        group:
          s.group === 'Developer Tools'
            ? 'Tools and Platforms'
            : s.name.includes('PostgreSQL') || s.name.includes('Supabase')
              ? 'Databases'
              : s.group === 'Backend Development'
                ? 'Web Development'
                : s.group,
        levelLabel: typeof s.levelLabel === 'string' ? s.levelLabel : '',
        description: s.description ?? '',
        orderIndex: idx + 1,
        published: true,
      }));
    } else {
      portfolio.skills = portfolio.skills.map((s, idx) => {
        if (
          s.id === 'sk-1' &&
          s.name === 'Kotlin' &&
          (s.description === 'Primary language for native Android application development.' || !s.description)
        ) {
          return {
            ...s,
            levelLabel: 'Foundational Knowledge',
            description:
              'Understanding of Kotlin fundamentals and concepts, applied while building Android applications with AI-assisted development tools.',
            orderIndex: typeof s.orderIndex === 'number' ? s.orderIndex : idx + 1,
            published: typeof s.published === 'boolean' ? s.published : true,
          };
        }
        if (s.id === 'sk-9' && s.description === 'Native Android IDE workflow, emulators, and debugging.') {
          return {
            ...s,
            levelLabel: typeof s.levelLabel === 'string' ? s.levelLabel : '',
            description: 'Android IDE workflow, emulators, and debugging.',
            orderIndex: typeof s.orderIndex === 'number' ? s.orderIndex : idx + 1,
            published: typeof s.published === 'boolean' ? s.published : true,
          };
        }
        if (s.id === 'sk-10' && s.description === 'Declarative native Android UI architecture.') {
          return {
            ...s,
            levelLabel: typeof s.levelLabel === 'string' ? s.levelLabel : '',
            description: 'Declarative Android UI concepts used in guided builds.',
            orderIndex: typeof s.orderIndex === 'number' ? s.orderIndex : idx + 1,
            published: typeof s.published === 'boolean' ? s.published : true,
          };
        }
        if (s.id === 'sk-14' && s.description === 'Rapid model prototyping and structured AI experimentation.') {
          return {
            ...s,
            levelLabel: typeof s.levelLabel === 'string' ? s.levelLabel : '',
            description: 'Rapid model prototyping and AI-assisted app development.',
            orderIndex: typeof s.orderIndex === 'number' ? s.orderIndex : idx + 1,
            published: typeof s.published === 'boolean' ? s.published : true,
          };
        }
        return {
          ...s,
          levelLabel: typeof s.levelLabel === 'string' ? s.levelLabel : '',
          description: typeof s.description === 'string' ? s.description : '',
          orderIndex: typeof s.orderIndex === 'number' ? s.orderIndex : idx + 1,
          published: typeof s.published === 'boolean' ? s.published : true,
        };
      });
    }
  }

  // Normalize learningInterests & remove V1.0 default Android Architecture card if untouched
  if (!Array.isArray(portfolio.learningInterests)) {
    portfolio.learningInterests = structuredClone(DEFAULT_LEARNING_INTERESTS);
  } else {
    portfolio.learningInterests = portfolio.learningInterests
      .filter(
        (item) =>
          !(
            item.id === 'li-1' &&
            item.title === 'Modern Android Architecture & Native Experiences'
          )
      )
      .map((item, idx) => ({
        ...item,
        description: typeof item.description === 'string' ? item.description : '',
        orderIndex: typeof item.orderIndex === 'number' ? item.orderIndex : idx + 1,
        published: typeof item.published === 'boolean' ? item.published : true,
      }));
  }

  // Normalize projects: cap eligible (published/visible, non-Android) featured at 2 and clear untouched shared placeholder GitHub URLs
  if (Array.isArray(portfolio.projects)) {
    let featuredCount = 0;
    portfolio.projects = portfolio.projects.map((project) => {
      const isEligible =
        project.category !== 'Android Development' &&
        (project.status === 'published' || project.status === 'placeholder');
      let featured = Boolean(project.featured) && isEligible;
      if (featured) {
        if (featuredCount < 2) {
          featuredCount += 1;
        } else {
          featured = false;
        }
      }
      const cleanedGithubUrl =
        project.isPlaceholder && project.githubUrl === 'https://github.com/akul2006'
          ? ''
          : typeof project.githubUrl === 'string'
            ? project.githubUrl.trim()
            : '';

      return {
        ...project,
        featured,
        githubUrl: cleanedGithubUrl,
        liveDemoUrl: typeof project.liveDemoUrl === 'string' ? project.liveDemoUrl.trim() : '',
      };
    });
  }

  // Upgrade untouched V1.0 internal hackathon entry & normalize achievement metadata
  if (!Array.isArray(portfolio.achievements)) {
    portfolio.achievements = structuredClone(INITIAL_PORTFOLIO.achievements);
  } else {
    portfolio.achievements = portfolio.achievements.map((ach, idx) => {
      if (
        ach.id === 'ach-internal-hackathon' &&
        ach.issuerOrContext === 'University Internal Hackathon'
      ) {
        return structuredClone(INITIAL_PORTFOLIO.achievements[0]);
      }
      return {
        ...ach,
        externalUrl: typeof ach.externalUrl === 'string' ? ach.externalUrl : '',
        mediaUrl: typeof ach.mediaUrl === 'string' ? ach.mediaUrl : '',
        featured: typeof ach.featured === 'boolean' ? ach.featured : idx === 0,
        orderIndex: typeof ach.orderIndex === 'number' ? ach.orderIndex : idx + 1,
      };
    });
  }

  // Seed initial 7 certifications once if this store predates Certifications V1.0
  if (!certificationsInitialized && (!Array.isArray(portfolio.certifications) || portfolio.certifications.length === 0)) {
    portfolio.certifications = structuredClone(INITIAL_PORTFOLIO.certifications);
    didSeedCertifications = true;
  } else if (!Array.isArray(portfolio.certifications)) {
    portfolio.certifications = [];
  } else {
    portfolio.certifications = portfolio.certifications.map((cert, idx) => ({
      ...cert,
      issueDate: typeof cert.issueDate === 'string' ? cert.issueDate : '',
      credentialId: typeof cert.credentialId === 'string' ? cert.credentialId : '',
      verificationUrl: typeof cert.verificationUrl === 'string' ? cert.verificationUrl : '',
      certificateImageUrl: typeof cert.certificateImageUrl === 'string' ? cert.certificateImageUrl : '',
      featured: typeof cert.featured === 'boolean' ? cert.featured : true,
      orderIndex: typeof cert.orderIndex === 'number' ? cert.orderIndex : idx + 1,
    }));
  }

  // Upgrade untouched V1.0 LinkedIn handle URL
  if (portfolio.socialLinks?.linkedin === 'https://www.linkedin.com/in/akulsharma22') {
    portfolio.socialLinks.linkedin = 'https://www.linkedin.com/in/akulsharma22/';
  }

  return { portfolio, didSeedCertifications };
}

export function ensureStorageDirs(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function readDatabase(): StoredDatabase {
  ensureStorageDirs();
  if (!fs.existsSync(DATA_FILE)) {
    const initial = cloneInitial();
    fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredDatabase>;
    const alreadyInitialized = Boolean(parsed.certificationsInitialized);
    const { portfolio, didSeedCertifications } = normalizePortfolio(
      parsed.portfolio ?? structuredClone(INITIAL_PORTFOLIO),
      alreadyInitialized
    );
    const db: StoredDatabase = {
      portfolio,
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
      adminCredentialHash: typeof parsed.adminCredentialHash === 'string' ? parsed.adminCredentialHash : null,
      certificationsInitialized: true,
      adminSecurity: parsed.adminSecurity,
    };
    if (!alreadyInitialized || didSeedCertifications) {
      writeDatabase(db);
    }
    return db;
  } catch {
    const fallback = cloneInitial();
    fs.writeFileSync(DATA_FILE, JSON.stringify(fallback, null, 2), 'utf8');
    return fallback;
  }
}

export function writeDatabase(next: StoredDatabase): void {
  ensureStorageDirs();
  const payload: StoredDatabase = {
    ...next,
    certificationsInitialized: next.certificationsInitialized ?? true,
  };
  const tempFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(payload, null, 2), 'utf8');
  fs.renameSync(tempFile, DATA_FILE);
}

export function getPublicPortfolio(portfolio: PortfolioState): PortfolioState {
  return {
    ...portfolio,
    projects: portfolio.projects.filter((p) => p.status === 'published' || p.status === 'placeholder'),
    androidApps: portfolio.androidApps.filter((a) => a.status === 'published' || a.status === 'placeholder'),
    achievements: [...(portfolio.achievements ?? [])]
      .filter((a) => a.status === 'published')
      .sort((a, b) => (a.featured ? 0 : 1) - (b.featured ? 0 : 1) || a.orderIndex - b.orderIndex),
    certifications: [...(portfolio.certifications ?? [])]
      .filter((c) => c.status === 'published')
      .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0)),
    education: [...portfolio.education].sort((a, b) => a.orderIndex - b.orderIndex),
    skills: [...(portfolio.skills ?? [])]
      .filter((s) => s.published !== false)
      .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0)),
    learningInterests: [...(portfolio.learningInterests ?? [])]
      .filter((item) => item.published === true)
      .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0)),
  };
}
