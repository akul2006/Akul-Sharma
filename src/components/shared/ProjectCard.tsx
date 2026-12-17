import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Code2 } from 'lucide-react';
import type { ProjectItem } from '../../types/portfolio.ts';
import { SafeImage } from '../ui/SafeImage.tsx';
import { isSafeExternalUrl } from '../../utils/colorContrast.ts';
import { handleDetailLinkClick } from '../../utils/returnNavigation.ts';

export function ProjectCard({ project }: { project: ProjectItem }) {
  const location = useLocation();
  const navigate = useNavigate();
  const targetPath = `/projects/${project.slug}`;
  const safeGithubUrl = isSafeExternalUrl(project.githubUrl) ? project.githubUrl.trim() : '';

  const onInspectClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    handleDetailLinkClick(e, navigate, targetPath, location.pathname);
  };

  return (
    <article
      className="group rounded-2xl border overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <Link
        to={targetPath}
        onClick={onInspectClick}
        className="block aspect-[4/3] overflow-hidden border-b"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <SafeImage
          src={project.coverImageUrl}
          alt={project.title}
          fallbackTitle={project.title}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </Link>

      <div className="p-5 sm:p-6 flex flex-col flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs mb-2" style={{ color: 'var(--text-muted)' }}>
          <span className="font-medium" style={{ color: 'var(--accent-primary)' }}>
            {project.category}
          </span>
          {project.featured && (
            <>
              <span aria-hidden="true">·</span>
              <span>Featured</span>
            </>
          )}
          {project.isPlaceholder && (
            <>
              <span aria-hidden="true">·</span>
              <span>Placeholder Slot</span>
            </>
          )}
        </div>

        <h3 className="font-display text-xl font-semibold leading-snug mb-2 text-balance" style={{ color: 'var(--text-primary)' }}>
          <Link to={targetPath} onClick={onInspectClick} className="hover:underline">
            {project.title}
          </Link>
        </h3>

        <p className="text-sm leading-relaxed mb-4 flex-1" style={{ color: 'var(--text-secondary)' }}>
          {project.shortDescription}
        </p>

        <div
          className="pt-3.5 border-t flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <p className="min-w-0 text-xs font-mono-tabular truncate" style={{ color: 'var(--text-muted)' }}>
            {project.techStack.slice(0, 4).join(' · ')}
          </p>
          <div className="flex items-center gap-3 shrink-0">
            {safeGithubUrl && (
              <a
                href={safeGithubUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`GitHub repository for ${project.title}`}
                className="inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap shrink-0 hover:underline"
                style={{ color: 'var(--text-secondary)' }}
              >
                <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>GitHub</span>
              </a>
            )}
            <Link
              to={targetPath}
              onClick={onInspectClick}
              className="inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap shrink-0 hover:underline"
              style={{ color: 'var(--accent-primary)' }}
            >
              Inspect <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
