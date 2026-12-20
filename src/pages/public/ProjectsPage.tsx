import React, { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { DEFAULT_SECTION_HEADINGS } from '../../data/initialPortfolio.ts';
import { usePortfolio } from '../../context/PortfolioContext.tsx';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.ts';
import { PageTransition } from '../../components/ui/MotionPrimitives.tsx';
import { ProjectCard } from '../../components/shared/ProjectCard.tsx';
import {
  getEligibleProjects,
  getPublicCategoryCounts,
  PUBLIC_PROJECT_CATEGORIES,
  type PublicProjectCategory,
} from '../../utils/projectEligibility.ts';

const CATEGORIES: Array<'All' | PublicProjectCategory> = [
  'All',
  ...PUBLIC_PROJECT_CATEGORIES,
];

const DISCIPLINE_SUMMARY: Array<{ category: PublicProjectCategory; summary: string }> = [
  {
    category: 'Web Development',
    summary: 'Full-stack web applications, responsive interfaces, and structured APIs.',
  },
  {
    category: 'AI-Powered Applications',
    summary: 'Practical software workflows enhanced with applied AI capabilities.',
  },
  {
    category: 'Experimental Projects',
    summary: 'Prototypes, hackathon builds, and focused engineering explorations.',
  },
];

export function ProjectsPage() {
  const { portfolio } = usePortfolio();
  const headings = { ...DEFAULT_SECTION_HEADINGS, ...portfolio.siteSettings.sectionHeadings };
  const [selectedCategory, setSelectedCategory] = useState<'All' | PublicProjectCategory>('All');

  useDocumentMeta({
    title: `Projects — ${portfolio.profile.displayName}`,
    description: `Software engineering projects across Web Development, AI-Powered Applications, and Experimental builds by ${portfolio.profile.displayName}.`,
  });

  const eligibleProjects = useMemo(
    () => getEligibleProjects(portfolio.projects),
    [portfolio.projects]
  );

  const categoryCounts = useMemo(
    () => getPublicCategoryCounts(portfolio.projects),
    [portfolio.projects]
  );

  const featuredProjects = useMemo(
    () => eligibleProjects.filter((p) => p.featured).slice(0, 2),
    [eligibleProjects]
  );

  const featuredIdSet = useMemo(
    () => new Set(featuredProjects.map((p) => p.id)),
    [featuredProjects]
  );

  const isUnfilteredView = selectedCategory === 'All';

  const visibleAllProjects = useMemo(() => {
    if (isUnfilteredView) {
      return eligibleProjects.filter((proj) => !featuredIdSet.has(proj.id));
    }
    return eligibleProjects.filter((proj) => proj.category === selectedCategory);
  }, [eligibleProjects, featuredIdSet, isUnfilteredView, selectedCategory]);

  const featuredGridClass =
    featuredProjects.length === 1
      ? 'grid grid-cols-1 max-w-2xl gap-6'
      : 'grid grid-cols-1 md:grid-cols-2 gap-6';

  return (
    <PageTransition>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pb-14 sm:pb-20">
        {/* 1. Initial Viewport: Software & Engineering Introductory Section Only */}
        <section
          className="min-h-[calc(100svh-4rem)] flex items-center py-12 sm:py-16 lg:py-20 border-b"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="w-full space-y-10 sm:space-y-12">
            <div className="max-w-3xl space-y-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-[13px]">
                <span className="font-semibold tracking-wide" style={{ color: 'var(--accent-primary)' }}>
                  Project Archive
                </span>
                <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>·</span>
                <span className="font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  {eligibleProjects.length} {eligibleProjects.length === 1 ? 'published project' : 'published projects'}
                </span>
              </div>
              <h1
                className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-balance"
                style={{ color: 'var(--text-primary)' }}
              >
                {headings.projectsPageHeading}
              </h1>
              <p className="text-base sm:text-lg leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Organized across Web Development, AI-Powered Applications, and Experimental builds. Entries marked as Placeholder Slots are structured templates ready for verified project publications via Admin.
              </p>
            </div>

            <div className="pt-8 border-t space-y-5" style={{ borderColor: 'var(--border-hairline)' }}>
              <h2
                className="font-display text-xl sm:text-2xl font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                {headings.projectsOverviewHeading}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8">
                {DISCIPLINE_SUMMARY.map((item) => {
                  const count = categoryCounts[item.category];
                  return (
                    <div key={item.category} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-display text-sm sm:text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {item.category}
                        </h3>
                        <span
                          className="text-xs font-mono-tabular shrink-0"
                          style={{ color: count > 0 ? 'var(--accent-primary)' : 'var(--text-muted)' }}
                        >
                          {count}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                        {item.summary}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 2. Project Catalog Below the Initial Viewport (Category Filter, Featured Entries, All Projects) */}
        <div className="pt-12 sm:pt-16 space-y-12">
          {/* Category Filter Dropdown */}
          <div
            className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="space-y-2 w-full sm:w-80">
              <label
                htmlFor="project-category-filter"
                className="block font-display text-lg font-semibold"
                style={{ color: 'var(--text-primary)' }}
              >
                Explore Projects by Category
              </label>
              <div className="relative">
                <select
                  id="project-category-filter"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value as 'All' | PublicProjectCategory)}
                  className="w-full h-11 pl-3.5 pr-10 rounded-xl border text-sm font-medium appearance-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                    outlineColor: 'var(--accent-primary)',
                  }}
                >
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category === 'All' ? 'All Projects' : category}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--text-muted)' }}
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>

          {/* Featured Entries (only shown in unfiltered All view; max 2 entries) */}
          {isUnfilteredView && (
            <section aria-labelledby="featured-entries-heading">
              <div className="flex items-center justify-between mb-6">
                <h2
                  id="featured-entries-heading"
                  className="font-display text-2xl font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Featured Entries
                </h2>
                <span className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  {featuredProjects.length} {featuredProjects.length === 1 ? 'entry' : 'entries'}
                </span>
              </div>

              {featuredProjects.length === 0 ? (
                <div
                  className="rounded-2xl border p-8 text-sm"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-muted)',
                  }}
                >
                  No projects are currently featured. All published projects are displayed below.
                </div>
              ) : (
                <div className={featuredGridClass}>
                  {featuredProjects.map((project) => (
                    <ProjectCard key={project.id} project={project} />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* All Projects (mutually exclusive with Featured Entries in unfiltered All view) */}
          <section aria-labelledby="all-projects-heading">
            <div className="flex items-center justify-between mb-6">
              <h2
                id="all-projects-heading"
                className="font-display text-2xl font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                {selectedCategory === 'All' ? 'All Projects' : selectedCategory}
              </h2>
              <span className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                {visibleAllProjects.length} {visibleAllProjects.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>

            {visibleAllProjects.length === 0 ? (
              isUnfilteredView && featuredProjects.length > 0 ? (
                <div
                  className="rounded-2xl border p-8 text-sm"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-muted)',
                  }}
                >
                  All currently published projects are showcased in Featured Entries above.
                </div>
              ) : (
                <div
                  className="rounded-2xl border p-12 text-center space-y-3"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <p className="font-display text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                    No matching projects found
                  </p>
                  <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                    {isUnfilteredView
                      ? 'No published projects are available yet.'
                      : 'Try selecting a different project category.'}
                  </p>
                  {!isUnfilteredView && (
                    <button
                      type="button"
                      onClick={() => setSelectedCategory('All')}
                      className="mt-2 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: 'var(--accent-primary)',
                        color: 'var(--accent-contrast)',
                      }}
                    >
                      Show All Projects
                    </button>
                  )}
                </div>
              )
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {visibleAllProjects.map((project) => (
                  <ProjectCard key={project.id} project={project} />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </PageTransition>
  );
}
