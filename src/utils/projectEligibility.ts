import type { ProjectCategory, ProjectItem } from '../types/portfolio.ts';

export type PublicProjectCategory = Exclude<ProjectCategory, 'Android Development'>;

export const PUBLIC_PROJECT_CATEGORIES: PublicProjectCategory[] = [
  'Web Development',
  'AI-Powered Applications',
  'Experimental Projects',
];

export function isAndroidProject(project: Pick<ProjectItem, 'category'>): boolean {
  return project.category === 'Android Development';
}

export function isPubliclyPublishedProject(project: Pick<ProjectItem, 'status'>): boolean {
  return project.status === 'published' || project.status === 'placeholder';
}

export function isEligiblePublicProject(
  project: Pick<ProjectItem, 'category' | 'status'>
): boolean {
  return !isAndroidProject(project) && isPubliclyPublishedProject(project);
}

export function getEligibleProjects(projects: ProjectItem[]): ProjectItem[] {
  return projects.filter(isEligiblePublicProject);
}

export function getPublicCategoryCounts(
  projects: ProjectItem[]
): Record<PublicProjectCategory, number> {
  const eligible = getEligibleProjects(projects);
  return {
    'Web Development': eligible.filter((p) => p.category === 'Web Development').length,
    'AI-Powered Applications': eligible.filter((p) => p.category === 'AI-Powered Applications').length,
    'Experimental Projects': eligible.filter((p) => p.category === 'Experimental Projects').length,
  };
}
