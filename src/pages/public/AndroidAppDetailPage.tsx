import React from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Code2, Download, PlayCircle, Smartphone } from 'lucide-react';
import { usePortfolio } from '../../context/PortfolioContext.tsx';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.ts';
import { PageTransition } from '../../components/ui/MotionPrimitives.tsx';
import { DeviceMockup } from '../../components/ui/DeviceMockup.tsx';
import { SafeImage } from '../../components/ui/SafeImage.tsx';
import { isSafeExternalUrl } from '../../utils/colorContrast.ts';
import { resolveDetailReturnTarget, savePendingScrollRestore } from '../../utils/returnNavigation.ts';

function isSafeDownloadUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  return isSafeExternalUrl(trimmed);
}

export function AndroidAppDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const location = useLocation();
  const { portfolio } = usePortfolio();
  const app = portfolio.androidApps.find((a) => a.slug === slug);

  const returnTarget = resolveDetailReturnTarget(location.pathname, location.state, '/android-lab');

  const handleReturnClick = () => {
    savePendingScrollRestore(returnTarget.from, returnTarget.scrollY);
  };

  useDocumentMeta({
    title: app
      ? `${app.name} — Android Development Lab — ${portfolio.profile.displayName}`
      : `Android App Not Found — ${portfolio.profile.displayName}`,
    description: app?.shortIntroduction || portfolio.siteSettings.metaDescription,
  });

  if (!app) {
    return (
      <PageTransition>
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
          <h1 className="font-display text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
            Android application not found
          </h1>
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

  const safeGithubUrl = isSafeExternalUrl(app.githubUrl) ? app.githubUrl.trim() : '';
  const safeApkUrl = isSafeDownloadUrl(app.apkDownloadUrl) ? app.apkDownloadUrl.trim() : '';
  const safeDemoUrl = isSafeExternalUrl(app.demoVideoUrl) ? app.demoVideoUrl.trim() : '';

  return (
    <PageTransition>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-12 sm:py-16">
        <Link
          to={returnTarget.from}
          state={{ restoreScrollY: returnTarget.scrollY }}
          onClick={handleReturnClick}
          className="inline-flex items-center gap-1.5 text-sm font-medium mb-8 hover:underline"
          style={{ color: 'var(--text-muted)' }}
        >
          <ArrowLeft className="w-4 h-4" /> Return
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Device Mockup Column */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div
              className="w-full rounded-3xl border p-8 flex justify-center"
              style={{
                background: 'var(--lab-surface)',
                color: 'var(--lab-text)',
                borderColor: 'var(--lab-border)',
              }}
            >
              <DeviceMockup appName={app.name} screenshots={app.screenshots} />
            </div>
          </div>

          {/* Specification & Story Column */}
          <div className="lg:col-span-7 space-y-8">
            <header className="space-y-4 pb-6 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
              <div className="flex items-center gap-4">
                <div
                  className="w-14 h-14 rounded-2xl border flex items-center justify-center shrink-0 overflow-hidden"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  {app.iconUrl ? (
                    <SafeImage src={app.iconUrl} alt={`${app.name} icon`} fallbackVariant="android" />
                  ) : (
                    <Smartphone className="w-6 h-6" style={{ color: 'var(--accent-primary)' }} />
                  )}
                </div>
                <div>
                  <p className="text-xs font-mono-tabular" style={{ color: 'var(--accent-primary)' }}>
                    Android Development Lab · {app.isPlaceholder ? 'Placeholder Template' : app.status}
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-balance" style={{ color: 'var(--text-primary)' }}>
                    {app.name}
                  </h1>
                </div>
              </div>

              <p className="text-base sm:text-lg leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {app.shortIntroduction}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {safeGithubUrl && (
                  <a
                    href={safeGithubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Code2 className="w-4 h-4" /> Visit GitHub Repository <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                )}

                {safeApkUrl ? (
                  <a
                    href={safeApkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    <Download className="w-4 h-4" /> Download APK
                  </a>
                ) : (
                  <span
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-xs"
                    style={{
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-muted)',
                    }}
                  >
                    APK not yet released
                  </span>
                )}

                {safeDemoUrl && (
                  <a
                    href={safeDemoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium"
                    style={{
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <PlayCircle className="w-4 h-4" /> Demo Video
                  </a>
                )}
              </div>
            </header>

            <section className="space-y-3">
              <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                Application Overview
              </h2>
              <p className="text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {app.detailedDescription}
              </p>
            </section>

            {app.coreFeatures.length > 0 && (
              <section className="space-y-3">
                <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  Core Features
                </h2>
                <ul className="space-y-2 list-disc pl-5 text-sm sm:text-base" style={{ color: 'var(--text-secondary)' }}>
                  {app.coreFeatures.map((feat, idx) => (
                    <li key={idx}>{feat}</li>
                  ))}
                </ul>
              </section>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div
                className="rounded-2xl border p-5 space-y-2"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <h3 className="font-display text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Kotlin & Android Technologies
                </h3>
                <p className="text-sm font-mono-tabular leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {app.kotlinAndAndroidTech.length > 0
                    ? app.kotlinAndAndroidTech.join(' · ')
                    : 'Kotlin · Android Studio'}
                </p>
              </div>

              <div
                className="rounded-2xl border p-5 space-y-2"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <h3 className="font-display text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Architecture
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {app.architectureInfo || 'Details can be added via Admin.'}
                </p>
              </div>
            </div>

            {app.aiCapabilities && (
              <section className="space-y-2">
                <h2 className="font-display text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  AI Capabilities
                </h2>
                <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {app.aiCapabilities}
                </p>
              </section>
            )}

            {app.developmentStory && (
              <section className="space-y-2">
                <h2 className="font-display text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  Development Story
                </h2>
                <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {app.developmentStory}
                </p>
              </section>
            )}
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
