import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Lock } from 'lucide-react';
import { usePortfolio } from '../../context/PortfolioContext.tsx';
import { isSafeHref } from '../../utils/colorContrast.ts';

export function Footer() {
  const { portfolio } = usePortfolio();
  const { profile, socialLinks, siteSettings } = portfolio;

  const exploreLinks = [
    { to: '/about', label: 'About' },
    { to: '/projects', label: 'Projects' },
    ...(siteSettings.showAndroidLabInNav ? [{ to: '/android-lab', label: 'Android Lab' }] : []),
    { to: '/achievements', label: 'Achievements' },
    ...(siteSettings.showCertificationsSection
      ? [{ to: '/achievements#certifications', label: 'Certifications' }]
      : []),
    { to: '/contact', label: 'Contact' },
  ];

  return (
    <footer
      className="border-t transition-colors"
      style={{
        borderColor: 'var(--border-hairline)',
        background: 'var(--bg-footer)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-9">
        <div
          className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 pb-6 border-b"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {/* Horizontal Navigation Group */}
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-6 gap-y-2"
          >
            <span
              className="text-xs font-semibold tracking-wider uppercase whitespace-nowrap shrink-0"
              style={{ color: 'var(--accent-primary)' }}
            >
              Explore
            </span>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
              {exploreLinks.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="inline-flex items-center min-h-[36px] text-sm font-medium whitespace-nowrap shrink-0 hover:underline transition-colors"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </nav>

          {/* Compact External & Admin Actions */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm">
            {isSafeHref(socialLinks.linkedin) && (
              <a
                href={socialLinks.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 min-h-[36px] whitespace-nowrap shrink-0 hover:underline"
                style={{ color: 'var(--text-secondary)' }}
              >
                LinkedIn <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
            {isSafeHref(socialLinks.github) && (
              <a
                href={socialLinks.github}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 min-h-[36px] whitespace-nowrap shrink-0 hover:underline"
                style={{ color: 'var(--text-secondary)' }}
              >
                GitHub <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
            {socialLinks.email && (
              <a
                href={`mailto:${socialLinks.email}`}
                className="inline-flex items-center min-h-[36px] whitespace-nowrap shrink-0 hover:underline"
                style={{ color: 'var(--text-secondary)' }}
              >
                {socialLinks.email}
              </a>
            )}
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 min-h-[36px] whitespace-nowrap shrink-0 hover:underline"
              style={{ color: 'var(--text-muted)' }}
            >
              <Lock className="w-3 h-3" aria-hidden="true" />
              Admin
            </Link>
          </div>
        </div>

        <div
          className="pt-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
          style={{ color: 'var(--text-muted)' }}
        >
          <p>© {new Date().getFullYear()} {profile.displayName}. All rights reserved.</p>
          <p>BTech Computer Technology · Software & Android Development</p>
        </div>
      </div>
    </footer>
  );
}
