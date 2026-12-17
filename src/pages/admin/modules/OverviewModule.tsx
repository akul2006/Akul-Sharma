import React from 'react';
import { ArrowUpRight, Database, FolderKanban, Inbox, Palette, Smartphone } from 'lucide-react';
import type { AdminPortfolioPayload } from '../../../types/portfolio.ts';

interface OverviewModuleProps {
  data: AdminPortfolioPayload;
  onNavigateModule: (moduleId: string) => void;
}

export function OverviewModule({ data, onNavigateModule }: OverviewModuleProps) {
  const publishedProjects = data.projects.filter((p) => p.status === 'published').length;
  const placeholderProjects = data.projects.filter((p) => p.isPlaceholder).length;
  const currentEdu = data.education.find((e) => e.isCurrent) ?? data.education[0];

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h2 className="font-display text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
          Workspace Overview
        </h2>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          Publishing mode is set to LIVE. Saved section updates immediately reflect on the public website.
        </p>
      </div>

      {/* Persistence Mode Banner */}
      <div
        className="rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'var(--accent-tint)',
              color: 'var(--accent-primary)',
            }}
          >
            <Database className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              {data.persistenceMode === 'supabase'
                ? 'Supabase Backend Connected'
                : 'Development Prototype Persistence Mode'}
            </p>
            <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {data.persistenceMode === 'supabase'
                ? 'PostgreSQL and Supabase environment variables detected.'
                : 'Changes persist locally to the Express server store. Production Supabase SQL schema is ready in supabase/schema.sql.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigateModule('settings')}
          className="text-xs font-semibold hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          style={{ color: 'var(--accent-primary)' }}
        >
          View Settings & Schema →
        </button>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          className="rounded-2xl border p-5 space-y-1"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Projects ({publishedProjects} published)
          </p>
          <p className="font-mono-tabular text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
            {data.projects.length}
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {placeholderProjects} placeholder slots
          </p>
        </div>

        <div
          className="rounded-2xl border p-5 space-y-1"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Android Lab Apps
          </p>
          <p className="font-mono-tabular text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
            {data.androidApps.length}
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Kotlin & Jetpack Compose
          </p>
        </div>

        <div
          className="rounded-2xl border p-5 space-y-1"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Academic CGPA / SGPA
          </p>
          <p className="font-mono-tabular text-2xl font-bold" style={{ color: 'var(--accent-primary)' }}>
            {currentEdu?.cgpa || '9.095'} / {currentEdu?.sgpa || '9.119'}
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {currentEdu?.branch || 'Computer Technology'}
          </p>
        </div>

        <div
          className="rounded-2xl border p-5 space-y-1"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Prototype Inquiries
          </p>
          <p className="font-mono-tabular text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
            {data.inquiries.length}
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Captured via Contact Form
          </p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigateModule('projects')}
          className="rounded-2xl border p-5 text-left transition-colors hover:opacity-90 cursor-pointer space-y-2"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <FolderKanban className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
          <div className="flex items-center justify-between">
            <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>
              Replace Project Placeholders
            </p>
            <ArrowUpRight className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
          </div>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Publish verified Web, AI, and Experimental builds.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateModule('android')}
          className="rounded-2xl border p-5 text-left transition-colors hover:opacity-90 cursor-pointer space-y-2"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <Smartphone className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
          <div className="flex items-center justify-between">
            <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>
              Manage Android Development Lab
            </p>
            <ArrowUpRight className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
          </div>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Upload app icons, screenshots, and APK links.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateModule('appearance')}
          className="rounded-2xl border p-5 text-left transition-colors hover:opacity-90 cursor-pointer space-y-2"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <Palette className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
          <div className="flex items-center justify-between">
            <p className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>
              Open Appearance Studio
            </p>
            <ArrowUpRight className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
          </div>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Configure default Light, Dark, Multicolor, or Custom palette.
          </p>
        </button>
      </div>

      {/* Recent Inquiries Preview */}
      <div
        className="rounded-2xl border p-6 space-y-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Inbox className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <h3 className="font-display text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              Recent Prototype Contact Inquiries
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onNavigateModule('settings')}
            className="text-xs font-semibold hover:underline cursor-pointer"
            style={{ color: 'var(--accent-primary)' }}
          >
            Manage Inbox
          </button>
        </div>

        {data.inquiries.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            No inquiries recorded yet. Submissions from the public Contact page appear here.
          </p>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
            {data.inquiries.slice(0, 3).map((inq) => (
              <div key={inq.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                    {inq.subject} — <span style={{ color: 'var(--text-muted)' }}>{inq.name} ({inq.email})</span>
                  </p>
                  <p className="text-xs line-clamp-1 mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    {inq.message}
                  </p>
                </div>
                <span className="text-xs font-mono-tabular shrink-0" style={{ color: 'var(--text-muted)' }}>
                  {new Date(inq.createdAt).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
