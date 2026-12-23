import type { PortfolioRepository } from '../portfolioRepository.ts';
import type { PortfolioState } from '../../src/types/portfolio.ts';
import type { RelatedLink } from './types.ts';

const CONTEXT_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export interface PortfolioContextSnapshot {
  structuredJson: string;
  allowedLinks: Map<string, RelatedLink>;
  placeholderTitles: Set<string>;
  verifiedProjectTitles: Set<string>;
  displayName: string;
  builtAt: number;
}

let cachedSnapshot: PortfolioContextSnapshot | null = null;

export function invalidatePortfolioContextCache(): void {
  cachedSnapshot = null;
}

function isSafeHttpUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Ignore malformed external URLs
  }
  return null;
}

export function buildPortfolioContextSnapshot(publicPortfolio: PortfolioState): PortfolioContextSnapshot {
  const allowedLinks = new Map<string, RelatedLink>();
  const placeholderTitles = new Set<string>();
  const verifiedProjectTitles = new Set<string>();

  const registerLink = (link: RelatedLink) => {
    allowedLinks.set(link.url, link);
  };

  registerLink({ label: 'Home', url: '/', kind: 'page' });
  registerLink({ label: 'About & Education', url: '/about', kind: 'page' });
  registerLink({ label: 'Projects Showcase', url: '/projects', kind: 'page' });
  if (publicPortfolio.siteSettings.showAndroidLabInNav) {
    registerLink({ label: 'Android Development Lab', url: '/android-lab', kind: 'page' });
  }
  registerLink({ label: 'Achievements & Certifications', url: '/achievements', kind: 'page' });
  registerLink({ label: 'Contact', url: '/contact', kind: 'page' });

  const githubUrl = isSafeHttpUrl(publicPortfolio.socialLinks.github);
  if (githubUrl) {
    registerLink({ label: 'GitHub Profile', url: githubUrl, kind: 'external' });
  }
  const linkedinUrl = isSafeHttpUrl(publicPortfolio.socialLinks.linkedin);
  if (linkedinUrl) {
    registerLink({ label: 'LinkedIn Profile', url: linkedinUrl, kind: 'external' });
  }
  for (const extra of publicPortfolio.socialLinks.additionalLinks ?? []) {
    const extraUrl = isSafeHttpUrl(extra.url);
    if (extraUrl && extra.label?.trim()) {
      registerLink({ label: extra.label.trim(), url: extraUrl, kind: 'external' });
    }
  }

  const projects = (publicPortfolio.projects ?? [])
    .filter((p) => p.status === 'published' || p.status === 'placeholder')
    .map((p) => {
      const isTpl = p.isPlaceholder || p.status === 'placeholder';
      if (isTpl) {
        placeholderTitles.add(p.title.trim().toLowerCase());
      } else {
        verifiedProjectTitles.add(p.title.trim().toLowerCase());
      }
      const detailPath = `/projects/${p.slug}`;
      registerLink({ label: p.title, url: detailPath, kind: 'project' });
      const gh = isSafeHttpUrl(p.githubUrl);
      if (gh) registerLink({ label: `${p.title} (GitHub)`, url: gh, kind: 'external' });
      const demo = isSafeHttpUrl(p.liveDemoUrl);
      if (demo) registerLink({ label: `${p.title} (Live Demo)`, url: demo, kind: 'external' });
      return {
        title: p.title,
        slug: p.slug,
        detailPath,
        category: p.category,
        status: isTpl ? 'placeholder_template' : p.status,
        isPlaceholder: isTpl,
        featured: p.featured,
        shortDescription: p.shortDescription,
        detailedDescription: p.detailedDescription,
        techStack: p.techStack,
        keyFeatures: p.keyFeatures,
        developmentChallenges: p.developmentChallenges,
        githubUrl: gh,
        liveDemoUrl: demo,
      };
    });

  const androidApps = (publicPortfolio.androidApps ?? [])
    .filter((a) => a.status === 'published' || a.status === 'placeholder')
    .map((a) => {
      const isTpl = a.isPlaceholder || a.status === 'placeholder';
      if (isTpl) {
        placeholderTitles.add(a.name.trim().toLowerCase());
      } else {
        verifiedProjectTitles.add(a.name.trim().toLowerCase());
      }
      const detailPath = `/android-lab/${a.slug}`;
      registerLink({ label: a.name, url: detailPath, kind: 'android' });
      const gh = isSafeHttpUrl(a.githubUrl);
      if (gh) registerLink({ label: `${a.name} (GitHub)`, url: gh, kind: 'external' });
      return {
        name: a.name,
        slug: a.slug,
        detailPath,
        status: isTpl ? 'placeholder_template' : a.status,
        isPlaceholder: isTpl,
        featured: a.featured,
        shortIntroduction: a.shortIntroduction,
        detailedDescription: a.detailedDescription,
        kotlinAndAndroidTech: a.kotlinAndAndroidTech,
        coreFeatures: a.coreFeatures,
        architectureInfo: a.architectureInfo,
        aiCapabilities: a.aiCapabilities,
        developmentStory: a.developmentStory,
        githubUrl: gh,
      };
    });

  const education = (publicPortfolio.education ?? []).map((e) => ({
    recordType: e.recordType ?? 'university',
    degree: e.degree,
    branch: e.branch,
    institution: e.institution,
    academicYear: e.academicYear,
    isCurrent: e.isCurrent,
    cgpa: e.cgpa || undefined,
    sgpa: e.sgpa || undefined,
    boardName: e.boardName || undefined,
    passingYear: e.passingYear || undefined,
    marksObtained: e.marksObtained ?? undefined,
    maxMarks: e.maxMarks ?? undefined,
    percentage: e.percentage ?? undefined,
    notes: e.notes || undefined,
  }));

  const achievements = (publicPortfolio.achievements ?? [])
    .filter((a) => a.status === 'published')
    .map((a) => ({
      title: a.title,
      category: a.category,
      dateLabel: a.dateLabel,
      issuerOrContext: a.issuerOrContext,
      description: a.description,
      featured: Boolean(a.featured),
    }));

  const certifications = publicPortfolio.siteSettings.showCertificationsSection
    ? (publicPortfolio.certifications ?? [])
        .filter((c) => c.status === 'published')
        .map((c) => {
          const vUrl = isSafeHttpUrl(c.verificationUrl);
          if (vUrl) registerLink({ label: `${c.name} Credential`, url: vUrl, kind: 'external' });
          return {
            name: c.name,
            issuingOrganization: c.issuingOrganization,
            issueDate: c.issueDate,
            credentialId: c.credentialId || undefined,
            verificationUrl: vUrl,
          };
        })
    : [];

  const skills = (publicPortfolio.skills ?? [])
    .filter((s) => s.published)
    .map((s) => ({
      name: s.name,
      group: s.group,
      levelLabel: s.levelLabel || undefined,
      description: s.description || undefined,
    }));

  const learningInterests = (publicPortfolio.learningInterests ?? [])
    .filter((l) => l.published)
    .map((l) => ({
      title: l.title,
      description: l.description || undefined,
    }));

  const structuredPayload = {
    profile: {
      displayName: publicPortfolio.profile.displayName,
      roleLabel: publicPortfolio.profile.roleLabel,
      primaryTagline: publicPortfolio.profile.primaryTagline,
      supportingTagline: publicPortfolio.profile.supportingTagline,
      location: publicPortfolio.profile.location,
      shortIntroduction: publicPortfolio.profile.shortIntroduction,
      homeIntroduction: publicPortfolio.profile.biography.homeIntroduction,
      aboutIntroduction: publicPortfolio.profile.biography.introduction,
      academicBackground: publicPortfolio.profile.biography.academicBackground,
      developmentJourney: publicPortfolio.profile.biography.developmentJourney,
      problemSolvingMindset: publicPortfolio.profile.biography.problemSolvingMindset,
      technologyInterests: publicPortfolio.profile.biography.technologyInterests,
      currentLearningGoals: publicPortfolio.profile.biography.currentLearningGoals,
      futureAmbitions: publicPortfolio.profile.biography.futureAmbitions,
      journeyStages: publicPortfolio.profile.biography.journeyStages ?? [],
    },
    education,
    skills,
    learningInterests,
    projects,
    androidApps,
    achievements,
    certifications,
    socialLinks: {
      github: githubUrl,
      linkedin: linkedinUrl,
      publicContactPage: '/contact',
      additionalLinks: (publicPortfolio.socialLinks.additionalLinks ?? [])
        .map((l) => ({ label: l.label, url: isSafeHttpUrl(l.url) }))
        .filter((l) => Boolean(l.url)),
    },
    availableNavigationPaths: Array.from(allowedLinks.values()),
  };

  return {
    structuredJson: JSON.stringify(structuredPayload),
    allowedLinks,
    placeholderTitles,
    verifiedProjectTitles,
    displayName: publicPortfolio.profile.displayName || 'Akul Sharma',
    builtAt: Date.now(),
  };
}

export async function getPortfolioContextSnapshot(
  repo: PortfolioRepository
): Promise<PortfolioContextSnapshot> {
  if (cachedSnapshot && Date.now() - cachedSnapshot.builtAt < CONTEXT_CACHE_TTL_MS) {
    return cachedSnapshot;
  }

  const publicPortfolio = await repo.getPublicPortfolio();
  const snapshot = buildPortfolioContextSnapshot(publicPortfolio);
  cachedSnapshot = snapshot;
  return snapshot;
}
