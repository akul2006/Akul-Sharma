import React from 'react';
import { BadgeCheck } from 'lucide-react';
import type { CertificationItem } from '../../types/portfolio.ts';

export function inferCertificationTrack(cert: Pick<CertificationItem, 'name' | 'issuingOrganization'>): string {
  const org = cert.issuingOrganization.toLowerCase();
  const title = cert.name.toLowerCase();

  if (org.includes('microsoft') || title.includes('microsoft')) {
    return 'Microsoft Learn';
  }
  if (title.includes('agent') || title.includes('workflow')) {
    return 'AI Agents';
  }
  if (title.includes('applied ai') || title.includes('artificial intelligence') || org.includes('openai')) {
    return 'AI';
  }
  if (
    title.includes('python') ||
    title.includes('kotlin') ||
    title.includes('java') ||
    title.includes('programming') ||
    org.includes('scaler')
  ) {
    return 'Programming';
  }
  if (title.includes('web') || title.includes('react') || title.includes('frontend') || title.includes('backend')) {
    return 'Web Development';
  }
  if (org.includes('kaggle')) {
    return 'AI';
  }
  return 'Technical Credential';
}

export function IssuerLogoMark({
  organization,
  className = 'w-5 h-5',
}: {
  organization: string;
  className?: string;
}) {
  const lower = organization.toLowerCase();

  // OpenAI Academy geometric hexagonal knot rosette
  if (lower.includes('openai')) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <path d="M12 3.2a3.3 3.3 0 0 1 3.1 2.2l.4 1.1 3.4 1.9a3.3 3.3 0 0 1 1.3 4.4l-.6 1-1.9 3.4a3.3 3.3 0 0 1-4.3 1.4l-1.1-.5-3.4 1.9a3.3 3.3 0 0 1-4.5-1.3l-.5-1.1L2 14.2a3.3 3.3 0 0 1 1.3-4.5l1-.6 1.9-3.4a3.3 3.3 0 0 1 4.4-1.4L12 3.2Z" />
        <polygon points="12 8.2 15.3 10.1 15.3 13.9 12 15.8 8.7 13.9 8.7 10.1" />
        <line x1="12" y1="8.2" x2="12" y2="3.2" />
        <line x1="15.3" y1="10.1" x2="19.6" y2="7.6" />
        <line x1="15.3" y1="13.9" x2="19.6" y2="16.4" />
        <line x1="12" y1="15.8" x2="12" y2="20.8" />
        <line x1="8.7" y1="13.9" x2="4.4" y2="16.4" />
        <line x1="8.7" y1="10.1" x2="4.4" y2="7.6" />
      </svg>
    );
  }

  // Kaggle crisp geometric "k" emblem
  if (lower.includes('kaggle')) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <line x1="7.5" y1="4.5" x2="7.5" y2="19.5" />
        <polyline points="16.5 9.5 9.5 14.5 16.5 19.5" />
      </svg>
    );
  }

  // Microsoft four-pane geometric grid
  if (lower.includes('microsoft')) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <rect x="4" y="4" width="7" height="7" rx="1" />
        <rect x="13" y="4" width="7" height="7" rx="1" opacity="0.82" />
        <rect x="4" y="13" width="7" height="7" rx="1" opacity="0.82" />
        <rect x="13" y="13" width="7" height="7" rx="1" opacity="0.65" />
      </svg>
    );
  }

  // Scaler geometric ascending stepped S mark
  if (lower.includes('scaler')) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <path d="M17.5 6.5h-7a3 3 0 0 0 0 6h3a3 3 0 0 1 0 6h-7" />
        <polyline points="14.5 4.2 17.8 6.5 14.5 8.8" />
      </svg>
    );
  }

  return <BadgeCheck className={className} aria-hidden="true" />;
}
