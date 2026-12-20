import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Code2, Cpu, Layers, Smartphone } from 'lucide-react';
import { DEFAULT_SECTION_HEADINGS } from '../../data/initialPortfolio.ts';
import { usePortfolio } from '../../context/PortfolioContext.tsx';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.ts';
import { PageTransition } from '../../components/ui/MotionPrimitives.tsx';
import { DeviceMockup } from '../../components/ui/DeviceMockup.tsx';
import { SafeImage } from '../../components/ui/SafeImage.tsx';
import { handleDetailLinkClick } from '../../utils/returnNavigation.ts';

export function AndroidLabPage() {
  const { portfolio } = usePortfolio();
  const navigate = useNavigate();
  const { androidApps, profile, siteSettings } = portfolio;
  const headings = { ...DEFAULT_SECTION_HEADINGS, ...siteSettings.sectionHeadings };

  const eligibleAndroidApps = useMemo(
    () => androidApps.filter((app) => app.status === 'published' || app.status === 'placeholder'),
    [androidApps]
  );

  const benchApps = useMemo(
    () => eligibleAndroidApps.filter((app) => app.featured),
    [eligibleAndroidApps]
  );

  const benchIdSet = useMemo(
    () => new Set(benchApps.map((app) => app.id)),
    [benchApps]
  );

  const catalogApps = useMemo(
    () => eligibleAndroidApps.filter((app) => !benchIdSet.has(app.id)),
    [eligibleAndroidApps, benchIdSet]
  );

  const [selectedId, setSelectedId] = useState<string>('');
  const touchStartX = useRef<number | null>(null);

  useDocumentMeta({
    title: `Android Development Lab — ${profile.displayName}`,
    description: `Dedicated Android Development Lab by ${profile.displayName}: Kotlin, Android Studio, Jetpack Compose, and AI-assisted mobile builds.`,
  });

  const activeIndex = Math.max(
    0,
    benchApps.findIndex((a) => a.id === selectedId)
  );
  const activeApp = benchApps[activeIndex] ?? benchApps[0] ?? null;
  const isFirstBenchApp = activeIndex <= 0;
  const isLastBenchApp = activeIndex >= benchApps.length - 1;

  const goPrevBenchApp = () => {
    if (isFirstBenchApp) return;
    setSelectedId(benchApps[activeIndex - 1].id);
  };

  const goNextBenchApp = () => {
    if (isLastBenchApp) return;
    setSelectedId(benchApps[activeIndex + 1].id);
  };

  return (
    <PageTransition>
      {/* Dedicated Lab Hero Banner with Distinct Mobile-Engineering Identity */}
      <section
        className="border-b py-14 sm:py-20"
        style={{
          background: 'var(--lab-surface)',
          color: 'var(--lab-text)',
          borderColor: 'var(--lab-border)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-blue-400">
                <Smartphone className="w-4 h-4" aria-hidden="true" />
                <span>Standalone Mobile Engineering Lab</span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-balance">
                {headings.androidLabPageHeading}
              </h1>

              <p className="text-base sm:text-lg leading-relaxed max-w-2xl opacity-90">
                Dedicated showcase for native Android applications designed and engineered by {profile.displayName} using Kotlin, Android Studio, Material Design 3, and AI-assisted workflows in Google AI Studio.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div className="rounded-xl border p-4" style={{ borderColor: 'var(--lab-border)' }}>
                  <Code2 className="w-4 h-4 text-blue-400 mb-2" aria-hidden="true" />
                  <p className="text-sm font-semibold">Kotlin &amp; Compose</p>
                  <p className="text-xs opacity-75 mt-1">Declarative UI and structured concurrency</p>
                </div>
                <div className="rounded-xl border p-4" style={{ borderColor: 'var(--lab-border)' }}>
                  <Layers className="w-4 h-4 text-blue-400 mb-2" aria-hidden="true" />
                  <p className="text-sm font-semibold">Android Studio</p>
                  <p className="text-xs opacity-75 mt-1">Clean architecture &amp; Material 3 systems</p>
                </div>
                <div className="rounded-xl border p-4" style={{ borderColor: 'var(--lab-border)' }}>
                  <Cpu className="w-4 h-4 text-blue-400 mb-2" aria-hidden="true" />
                  <p className="text-sm font-semibold">AI-Assisted Builds</p>
                  <p className="text-xs opacity-75 mt-1">Rapid mobile prototyping with Google AI Studio</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--lab-border)' }}>
                <SafeImage
                  src="/src/assets/images/android_lab_device_hero_1796658458576.jpg"
                  alt="Android flagship smartphone showcase"
                  fallbackVariant="android"
                  loading="eager"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Device Previewer + Catalog */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20">
        {eligibleAndroidApps.length === 0 ? (
          <div
            className="rounded-2xl border p-12 text-center space-y-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <Smartphone className="w-8 h-8 mx-auto" style={{ color: 'var(--accent-primary)' }} />
            <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
              No Android Applications Published Yet
            </h2>
            <p className="text-sm max-w-md mx-auto" style={{ color: 'var(--text-muted)' }}>
              Use the Android Application Manager in the Administrative Dashboard (/admin) to add Kotlin apps, device screenshots, and repository links.
            </p>
          </div>
        ) : (
          <div className="space-y-16">
            {/* Interactive Lab Device Bench (Featured Apps Only, No GitHub Hyperlink) */}
            {activeApp ? (
              <div
                onTouchStart={(e) => {
                  touchStartX.current = e.changedTouches[0]?.clientX ?? null;
                }}
                onTouchEnd={(e) => {
                  if (touchStartX.current === null || benchApps.length <= 1) return;
                  const delta = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
                  touchStartX.current = null;
                  if (Math.abs(delta) > 45) {
                    if (delta < 0) goNextBenchApp();
                    else goPrevBenchApp();
                  }
                }}
                className="rounded-3xl border p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="lg:col-span-5 flex justify-center">
                  <DeviceMockup
                    appName={activeApp.name}
                    screenshots={activeApp.screenshots}
                  />
                </div>

                <div className="lg:col-span-7 space-y-5">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                    <span className="font-sans font-semibold" style={{ color: 'var(--accent-primary)' }}>
                      Interactive Device Bench
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeApp.isPlaceholder ? 'Placeholder Slot' : activeApp.status}</span>
                    {activeApp.kotlinAndAndroidTech.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{activeApp.kotlinAndAndroidTech.slice(0, 4).join(' · ')}</span>
                      </>
                    )}
                  </div>

                  <h2 className="font-display text-3xl font-bold text-balance" style={{ color: 'var(--text-primary)' }}>
                    {activeApp.name}
                  </h2>

                  <p className="text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {activeApp.detailedDescription}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div
                      className="rounded-xl border p-4"
                      style={{
                        backgroundColor: 'var(--bg-surface-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <p className="text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                        Architecture
                      </p>
                      <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {activeApp.architectureInfo || 'Documented per module in app details.'}
                      </p>
                    </div>
                    <div
                      className="rounded-xl border p-4"
                      style={{
                        backgroundColor: 'var(--bg-surface-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <p className="text-xs font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
                        AI Capabilities
                      </p>
                      <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {activeApp.aiCapabilities || 'Standard native mobile workflow.'}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                    <Link
                      to={`/android-lab/${activeApp.slug}`}
                      onClick={(e) =>
                        handleDetailLinkClick(
                          e,
                          navigate,
                          `/android-lab/${activeApp.slug}`,
                          '/android-lab'
                        )
                      }
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0"
                      style={{
                        backgroundColor: 'var(--accent-primary)',
                        color: 'var(--accent-contrast)',
                      }}
                    >
                      Open Full App Case Study <ArrowRight className="w-4 h-4" />
                    </Link>

                    {/* Arrow-Only Interactive Device Bench Carousel Controls */}
                    {benchApps.length > 1 && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={goPrevBenchApp}
                          disabled={isFirstBenchApp}
                          aria-label="Previous featured Android app"
                          className="w-11 h-11 rounded-lg border flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                          style={{
                            backgroundColor: 'var(--bg-surface-elevated)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={goNextBenchApp}
                          disabled={isLastBenchApp}
                          aria-label="Next featured Android app"
                          className="w-11 h-11 rounded-lg border flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                          style={{
                            backgroundColor: 'var(--bg-surface-elevated)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div
                className="rounded-2xl border p-8 space-y-2"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <p className="text-xs font-semibold" style={{ color: 'var(--accent-primary)' }}>
                  Interactive Device Bench
                </p>
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                  No Android applications are currently featured in the Interactive Device Bench. All published applications are listed in the catalog below.
                </p>
              </div>
            )}

            {/* Android Application Catalog (Mutually Exclusive with Device Bench, No APK Availability Labels) */}
            <div>
              <div className="flex items-center justify-between mb-6">
                <h2 className="font-display text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  {headings.androidLabCatalogHeading}
                </h2>
                <span className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                  {catalogApps.length} {catalogApps.length === 1 ? 'application' : 'applications'}
                </span>
              </div>

              {catalogApps.length === 0 ? (
                <div
                  className="rounded-2xl border p-8 text-sm"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-muted)',
                  }}
                >
                  All currently published Android applications are showcased in the Interactive Device Bench above.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {catalogApps.map((app) => (
                    <article
                      key={app.id}
                      className="rounded-2xl border p-6 sm:p-8 flex flex-col justify-between gap-6"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="flex items-start gap-4">
                        <div
                          className="w-14 h-14 rounded-2xl border flex items-center justify-center shrink-0 overflow-hidden"
                          style={{
                            backgroundColor: 'var(--bg-surface-elevated)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        >
                          {app.iconUrl ? (
                            <SafeImage src={app.iconUrl} alt={`${app.name} icon`} fallbackVariant="android" />
                          ) : (
                            <Smartphone className="w-6 h-6" style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
                          )}
                        </div>

                        <div className="space-y-1.5 min-w-0">
                          <p className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                            {app.isPlaceholder ? 'Placeholder Slot' : app.status}
                          </p>
                          <h3 className="font-display text-xl font-semibold text-balance" style={{ color: 'var(--text-primary)' }}>
                            <Link
                              to={`/android-lab/${app.slug}`}
                              onClick={(e) =>
                                handleDetailLinkClick(
                                  e,
                                  navigate,
                                  `/android-lab/${app.slug}`,
                                  '/android-lab'
                                )
                              }
                              className="hover:underline"
                            >
                              {app.name}
                            </Link>
                          </h3>
                          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                            {app.shortIntroduction}
                          </p>
                        </div>
                      </div>

                      <div className="pt-4 border-t flex items-center justify-between gap-4" style={{ borderColor: 'var(--border-hairline)' }}>
                        <span className="min-w-0 text-xs font-mono-tabular truncate" style={{ color: 'var(--text-muted)' }}>
                          {app.kotlinAndAndroidTech.slice(0, 3).join(' · ')}
                        </span>
                        <Link
                          to={`/android-lab/${app.slug}`}
                          onClick={(e) =>
                            handleDetailLinkClick(
                              e,
                              navigate,
                              `/android-lab/${app.slug}`,
                              '/android-lab'
                            )
                          }
                          className="inline-flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap shrink-0 hover:underline"
                          style={{ color: 'var(--accent-primary)' }}
                        >
                          Inspect App <ArrowUpRight className="w-4 h-4" />
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </PageTransition>
  );
}
