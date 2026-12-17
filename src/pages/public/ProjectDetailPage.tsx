import React from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Code2, ExternalLink } from 'lucide-react';
import { usePortfolio } from '../../context/PortfolioContext.tsx';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.ts';
import { PageTransition } from '../../components/ui/MotionPrimitives.tsx';
import { SafeImage } from '../../components/ui/SafeImage.tsx';
import { isSafeExternalUrl } from '../../utils/colorContrast.ts';
import { resolveDetailReturnTarget, savePendingScrollRestore } from '../../utils/returnNavigation.ts';

export function ProjectDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const { portfolio } = usePortfolio();
  const project = portfolio.projects.find((p) => p.slug === slug);

  const returnTarget = resolveDetailReturnTarget(location.pathname, location.state, '/projects');

  const handleReturnClick = () => {
    savePendingScrollRestore(returnTarget.from, returnTarget.scrollY);
  };

  useDocumentMeta({
    title: project ? `${project.title} — ${portfolio.profile.displayName}` : `Project Not Found — ${portfolio.profile.displayName}`,
    description: project?.shortDescription || portfolio.siteSettings.metaDescription,
  });

  if (!project) {
    return (
      <PageTransition>
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
          <h1 className="font-display text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Project entry not found
          </h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            This project may have been archived or removed from the public showcase.
          </p>
          <Link
            to={returnTarget.from}
            state={{ restoreScrollY: returnTarget.scrollY }}
            onClick={handleReturnClick}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-contrast)',
            }}
          >
            <ArrowLeft className="w-4 h-4" /> Return
          </Link>
        </div>
      </PageTransition>
    );
  }

  const createdDate = new Date(project.createdAt).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });
  const updatedDate = new Date(project.updatedAt).toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });

  return (
    <PageTransition>
      <article className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 py-12 sm:py-16">
        <Link
          to={returnTarget.from}
          state={{ restoreScrollY: returnTarget.scrollY }}
          onClick={handleReturnClick}
          className="inline-flex items-center gap-1.5 text-sm font-medium mb-8 hover:underline"
          style={{ color: 'var(--text-muted)' }}
        >
          <ArrowLeft className="w-4 h-4" /> Return
        </Link>

        {/* Header */}
        <header className="space-y-4 pb-8 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
            <span className="font-sans font-semibold" style={{ color: 'var(--accent-primary)' }}>
              {project.category}
            </span>
            <span aria-hidden="true">·</span>
            <span>Status: {project.isPlaceholder ? 'Placeholder Template' : project.status}</span>
            <span aria-hidden="true">·</span>
            <span>Created {createdDate}</span>
            <span aria-hidden="true">·</span>
            <span>Updated {updatedDate}</span>
          </div>

          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-balance" style={{ color: 'var(--text-primary)' }}>
            {project.title}
          </h1>

          <p className="text-base sm:text-lg leading-relaxed max-w-3xl" style={{ color: 'var(--text-secondary)' }}>
            {project.shortDescription}
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            {isSafeExternalUrl(project.githubUrl) && (
              <a
                href={project.githubUrl.trim()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border text-sm font-medium transition-colors"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
              >
                <Code2 className="w-4 h-4" aria-hidden="true" />
                Visit GitHub Repository
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
            {isSafeExternalUrl(project.liveDemoUrl) && (
              <a
                href={project.liveDemoUrl.trim()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-contrast)',
                }}
              >
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
                Live Demo
              </a>
            )}
          </div>
        </header>

        {/* Cover Image */}
        <div
          className="my-10 rounded-2xl border overflow-hidden aspect-[16/10]"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <SafeImage
            src={project.coverImageUrl}
            alt={project.title}
            fallbackTitle={project.title}
            loading="eager"
          />
        </div>

        {/* Overview & Details */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-8 space-y-10">
            <section className="space-y-3">
              <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                Overview
              </h2>
              <p className="text-base leading-relaxed whitespace-pre-line" style={{ color: 'var(--text-secondary)' }}>
                {project.detailedDescription}
              </p>
            </section>

            {project.keyFeatures.length > 0 && (
              <section className="space-y-3">
                <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  Key Features
                </h2>
                <ul className="space-y-2.5 list-disc pl-5 text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>
                  {project.keyFeatures.map((feat, idx) => (
                    <li key={idx}>{feat}</li>
                  ))}
                </ul>
              </section>
            )}

            {project.developmentChallenges.length > 0 && (
              <section className="space-y-3">
                <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  Development Challenges
                </h2>
                <ul className="space-y-2.5 list-disc pl-5 text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>
                  {project.developmentChallenges.map((chal, idx) => (
                    <li key={idx}>{chal}</li>
                  ))}
                </ul>
              </section>
            )}

            {project.screenshots.length > 1 && (
              <section className="space-y-4">
                <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  Screenshots
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {project.screenshots.map((shot, i) => (
                    <div
                      key={i}
                      className="rounded-xl border overflow-hidden aspect-[4/3]"
                      style={{ borderColor: 'var(--border-hairline)' }}
                    >
                      <SafeImage src={shot} alt={`${project.title} screenshot ${i + 1}`} />
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          <aside className="lg:col-span-4 space-y-6">
            <div
              className="rounded-2xl border p-6 space-y-4"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <h2 className="font-display text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                Technology Stack
              </h2>
              <p className="text-sm leading-relaxed font-mono-tabular" style={{ color: 'var(--text-secondary)' }}>
                {project.techStack.join(' · ')}
              </p>
            </div>
          </aside>
        </div>
      </article>
    </PageTransition>
  );
}
