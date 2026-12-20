import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  ChevronLeft,
  ChevronRight,
  Layers,
  Smartphone,
} from 'lucide-react';
import { DEFAULT_SECTION_HEADINGS } from '../../data/initialPortfolio.ts';
import { usePortfolio } from '../../context/PortfolioContext.tsx';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.ts';
import { SafeImage } from '../../components/ui/SafeImage.tsx';
import { DeviceMockup } from '../../components/ui/DeviceMockup.tsx';
import { PageTransition, RevealBlock } from '../../components/ui/MotionPrimitives.tsx';
import { ProjectCard } from '../../components/shared/ProjectCard.tsx';
import { isSafeHref } from '../../utils/colorContrast.ts';
import { getEligibleProjects } from '../../utils/projectEligibility.ts';
import { handleDetailLinkClick } from '../../utils/returnNavigation.ts';

export function HomePage() {
  const { portfolio, loading } = usePortfolio();
  const navigate = useNavigate();
  const { profile, hero, education, projects, androidApps, achievements, socialLinks, siteSettings } =
    portfolio;
  const headings = { ...DEFAULT_SECTION_HEADINGS, ...siteSettings.sectionHeadings };

  useDocumentMeta({
    title: siteSettings.siteTitle,
    description: siteSettings.metaDescription,
  });

  const currentEdu = education.find((e) => e.isCurrent) ?? education[0];
  const eligibleProjects = getEligibleProjects(projects);
  const featuredProjects = eligibleProjects.filter((p) => p.featured).slice(0, 2);
  const displayProjects = featuredProjects.length > 0 ? featuredProjects : eligibleProjects.slice(0, 3);

  // Synchronized Android Development Lab Carousel state
  const featuredAndroidApps = androidApps.filter((a) => a.featured);
  const carouselApps = featuredAndroidApps.length > 0 ? featuredAndroidApps : androidApps;
  const [activeAppIndex, setActiveAppIndex] = useState(0);
  const safeAppIndex = carouselApps.length > 0 ? activeAppIndex % carouselApps.length : 0;
  const activeAndroidApp = carouselApps[safeAppIndex];

  // Touch swipe tracking for mobile Android Lab carousel
  const touchStartX = useRef<number | null>(null);

  const goPrevApp = () => {
    if (carouselApps.length <= 1) return;
    setActiveAppIndex((prev) => (prev - 1 + carouselApps.length) % carouselApps.length);
  };

  const goNextApp = () => {
    if (carouselApps.length <= 1) return;
    setActiveAppIndex((prev) => (prev + 1) % carouselApps.length);
  };

  const handleCarouselKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrevApp();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNextApp();
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || carouselApps.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) >= 44) {
      if (delta > 0) goPrevApp();
      else goNextApp();
    }
  };

  return (
    <PageTransition>
      {/* 1. Editorial Hero Section */}
      <section
        className="home-section-hero relative overflow-x-clip border-b"
        style={{
          background: 'var(--bg-section-hero)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-7 sm:py-9 lg:py-11">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
            {/* Left Column: Editorial Typographic Hierarchy */}
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-sm sm:text-[15px] font-medium mb-2.5" style={{ color: 'var(--accent-primary)' }}>
                {profile.roleLabel}
              </p>

              <h1
                className="font-display text-[clamp(2.5rem,5vw,4.5rem)] font-bold tracking-tight leading-[1.05] text-balance"
                style={{ color: 'var(--text-primary)' }}
              >
                {profile.displayName.toUpperCase()}
              </h1>

              <p
                className="font-display italic text-[clamp(1.375rem,2.4vw,2rem)] mt-2.5 leading-snug text-balance"
                style={{ color: 'var(--text-secondary)' }}
              >
                “{profile.primaryTagline}”
              </p>

              <p className="text-sm sm:text-base font-medium mt-1.5" style={{ color: 'var(--text-muted)' }}>
                {profile.supportingTagline}
              </p>

              <p
                className="text-base sm:text-[18px] leading-[1.6] mt-3.5 max-w-2xl"
                style={{ color: 'var(--text-secondary)' }}
              >
                {profile.shortIntroduction}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-3.5">
                <Link
                  to={hero.primaryCtaLink || '/projects'}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm sm:text-[15px] font-semibold transition-transform duration-150 hover:-translate-y-0.5 whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  {hero.primaryCtaLabel || 'Explore My Work'}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>

                <Link
                  to={hero.secondaryCtaLink || '/about'}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border text-sm sm:text-[15px] font-medium transition-colors whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {hero.secondaryCtaLabel || 'Discover My Journey'}
                </Link>
              </div>
            </div>

            {/* Right Column: Perfect 1:1 Circular Profile Photograph with Soft Ambient Glow */}
            {hero.showPortrait && (
              <div className="lg:col-span-5 flex items-center justify-center py-2">
                <div className="relative w-56 sm:w-68 md:w-76 lg:w-[350px] xl:w-[380px] aspect-square flex items-center justify-center shrink-0">
                  {/* Outer atmospheric radial bloom */}
                  <div
                    aria-hidden="true"
                    className="portrait-ambient-aura pointer-events-none absolute -inset-6 sm:-inset-8 rounded-full blur-3xl"
                    style={{
                      opacity: 'var(--portrait-glow-opacity, 0.38)',
                      background:
                        'radial-gradient(circle at 38% 36%, var(--accent-primary) 0%, color-mix(in srgb, var(--accent-secondary) 75%, transparent) 46%, transparent 74%)',
                    }}
                  />
                  {/* Inner soft luminous halo */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-2 rounded-full blur-xl"
                    style={{
                      background:
                        'radial-gradient(circle, color-mix(in srgb, var(--accent-primary) 34%, transparent) 0%, transparent 72%)',
                    }}
                  />
                  {/* Crisp Circular Frame */}
                  <div
                    className="relative z-10 w-full h-full rounded-full border-2 p-1.5"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'color-mix(in srgb, var(--accent-primary) 38%, var(--border-strong))',
                      boxShadow:
                        '0 14px 38px -10px color-mix(in srgb, var(--accent-primary) 34%, transparent)',
                    }}
                  >
                    <div className="w-full h-full rounded-full overflow-hidden">
                      <SafeImage
                        src={hero.photoUrl}
                        alt={hero.photoAlt || profile.profilePhotoAlt}
                        objectPosition={
                          !hero.photoObjectPosition || hero.photoObjectPosition === 'center top'
                            ? '50% 20%'
                            : hero.photoObjectPosition
                        }
                        fallbackVariant="portrait"
                        fallbackTitle={`${profile.displayName} Portrait`}
                        loading="eager"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 2. Verified Academic Highlights Strip */}
          <div
            className="mt-6 lg:mt-8 pt-5 border-t grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="space-y-0.5">
              <p className="text-xs sm:text-[13px] font-medium" style={{ color: 'var(--text-muted)' }}>
                Academic Program
              </p>
              <p className="text-base sm:text-[17px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                {currentEdu?.degree || 'BTech'} · {currentEdu?.branch || 'Computer Technology'}
              </p>
            </div>

            <div className="space-y-0.5">
              <p className="text-xs sm:text-[13px] font-medium" style={{ color: 'var(--text-muted)' }}>
                Current CGPA
              </p>
              <p className="font-mono-tabular text-2xl sm:text-[26px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                {currentEdu?.cgpa || '9.095'}
              </p>
            </div>

            <div className="space-y-0.5">
              <p className="text-xs sm:text-[13px] font-medium" style={{ color: 'var(--text-muted)' }}>
                Current SGPA
              </p>
              <p className="font-mono-tabular text-2xl sm:text-[26px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                {currentEdu?.sgpa || '9.119'}
              </p>
            </div>

            <div className="space-y-0.5">
              <p className="text-xs sm:text-[13px] font-medium" style={{ color: 'var(--text-muted)' }}>
                Verified Recognition
              </p>
              <p className="text-sm sm:text-[15px] font-semibold leading-snug" style={{ color: 'var(--accent-primary)' }}>
                {achievements[0]?.title || 'First Prize — University Internal Hackathon'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Brief Editorial About Preview */}
      <section
        className="home-section-about border-b"
        style={{
          background: 'var(--bg-section-about)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <RevealBlock className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-7 sm:py-9 lg:py-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
            <div className="lg:col-span-4 space-y-1.5">
              <p className="text-xs sm:text-[13px] font-semibold tracking-wide" style={{ color: 'var(--accent-primary)' }}>
                {headings.homeAboutEyebrow}
              </p>
              <h2
                className="font-display text-[clamp(1.75rem,3vw,2.5rem)] font-bold leading-tight text-balance"
                style={{ color: 'var(--text-primary)' }}
              >
                {headings.homeAboutHeading}
              </h2>
            </div>

            <div className="lg:col-span-8 space-y-3">
              <p
                className="text-base sm:text-[17px] leading-[1.65] whitespace-pre-line"
                style={{ color: 'var(--text-secondary)' }}
              >
                {profile.biography.homeIntroduction || profile.biography.introduction}
              </p>
              <p
                className="text-base sm:text-[17px] leading-[1.65] whitespace-pre-line"
                style={{ color: 'var(--text-secondary)' }}
              >
                {profile.biography.developmentJourney}
              </p>
              <p className="pt-2.5 border-t text-xs sm:text-[13px] font-mono-tabular" style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}>
                Core Focus · Kotlin · Jetpack Compose · TypeScript · React · PostgreSQL · Google AI Studio
              </p>
            </div>
          </div>
        </RevealBlock>
      </section>

      {/* 4. Featured Project Showcase */}
      <section
        className="home-section-projects border-b"
        style={{
          background: 'var(--bg-section-projects)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-7 sm:py-9 lg:py-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
            <div>
              <p className="text-xs sm:text-[13px] font-semibold tracking-wide mb-1" style={{ color: 'var(--accent-primary)' }}>
                {headings.homeProjectsEyebrow}
              </p>
              <h2
                className="font-display text-[clamp(1.85rem,3.2vw,2.75rem)] font-bold text-balance"
                style={{ color: 'var(--text-primary)' }}
              >
                {headings.homeProjectsHeading}
              </h2>
            </div>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 text-sm sm:text-[15px] font-semibold whitespace-nowrap shrink-0 hover:underline"
              style={{ color: 'var(--accent-primary)' }}
            >
              View all categories <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-72 rounded-2xl border animate-pulse"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {displayProjects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. Dedicated Standalone ANDROID DEVELOPMENT LAB Synchronized Carousel */}
      <section
        aria-roledescription="carousel"
        aria-label="Featured Android Development Lab applications"
        tabIndex={0}
        onKeyDown={handleCarouselKeyDown}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="border-b py-8 sm:py-10 lg:py-12 focus:outline-none"
        style={{
          background: 'var(--lab-surface)',
          color: 'var(--lab-text)',
          borderColor: 'var(--lab-border)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
            <div className="lg:col-span-7 space-y-3.5">
              <div className="inline-flex items-center gap-2 text-xs sm:text-[13px] font-semibold tracking-wide text-blue-400">
                <Smartphone className="w-4 h-4" aria-hidden="true" />
                <span>Dedicated Mobile Engineering Showcase</span>
              </div>

              <h2 className="font-display text-[clamp(2rem,3.6vw,3rem)] font-bold tracking-tight text-balance">
                {headings.homeAndroidLabHeading}
              </h2>

              <p className="text-base sm:text-[17px] leading-[1.6] max-w-2xl opacity-90">
                A dedicated engineering space for native Android applications built with Kotlin, Android Studio, Material Design 3, and AI-assisted prototyping via Google AI Studio.
              </p>

              {activeAndroidApp && (
                <div
                  key={activeAndroidApp.id}
                  className="rounded-2xl border p-4 sm:p-5 space-y-3 transition-opacity duration-200"
                  style={{
                    borderColor: 'var(--lab-border)',
                    backgroundColor: 'rgba(255, 255, 255, 0.04)',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs sm:text-[13px] font-mono-tabular text-blue-300">
                      Featured Entry {safeAppIndex + 1} of {carouselApps.length}
                      {activeAndroidApp.isPlaceholder ? ' · Placeholder Template' : ` · ${activeAndroidApp.status}`}
                    </span>
                    <span className="text-xs sm:text-[13px] font-mono-tabular opacity-80">
                      {activeAndroidApp.kotlinAndAndroidTech.slice(0, 4).join(' · ')}
                    </span>
                  </div>

                  <h3 className="font-display text-2xl sm:text-[28px] font-semibold leading-snug text-balance">
                    {activeAndroidApp.name}
                  </h3>

                  <p className="text-[15px] sm:text-base leading-relaxed opacity-90">
                    {activeAndroidApp.shortIntroduction}
                  </p>

                  {activeAndroidApp.architectureInfo && (
                    <p className="text-xs sm:text-sm opacity-75 leading-relaxed">
                      {activeAndroidApp.architectureInfo}
                    </p>
                  )}

                  <div className="pt-0.5 flex flex-wrap items-center justify-between gap-4">
                    <Link
                      to={`/android-lab/${activeAndroidApp.slug}`}
                      onClick={(e) =>
                        handleDetailLinkClick(
                          e,
                          navigate,
                          `/android-lab/${activeAndroidApp.slug}`,
                          '/'
                        )
                      }
                      className="inline-flex items-center gap-2 text-sm sm:text-[15px] font-semibold text-blue-400 hover:underline"
                    >
                      Inspect Android App <ArrowUpRight className="w-4 h-4" />
                    </Link>

                    {/* Simplified Arrow-Only Synchronized Carousel Controls */}
                    {carouselApps.length > 1 && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={goPrevApp}
                          aria-label="Previous Android application"
                          className="w-11 h-11 rounded-lg border flex items-center justify-center transition-colors hover:bg-white/10 cursor-pointer"
                          style={{ borderColor: 'var(--lab-border)' }}
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={goNextApp}
                          aria-label="Next Android application"
                          className="w-11 h-11 rounded-lg border flex items-center justify-center transition-colors hover:bg-white/10 cursor-pointer"
                          style={{ borderColor: 'var(--lab-border)' }}
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-0.5">
                <Link
                  to="/android-lab"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm sm:text-[15px] font-semibold bg-blue-500 text-white hover:bg-blue-600 transition-colors whitespace-nowrap shrink-0"
                >
                  Enter Android Development Lab <ArrowRight className="w-4 h-4" />
                </Link>
                <span className="text-xs sm:text-[13px] opacity-80 font-mono-tabular">
                  {androidApps.length} showcase {androidApps.length === 1 ? 'entry' : 'entries'}
                </span>
              </div>
            </div>

            {/* Synchronized Smartphone Mockup Preview */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center">
              {activeAndroidApp ? (
                <DeviceMockup
                  appName={activeAndroidApp.name}
                  screenshots={activeAndroidApp.screenshots}
                  hideInternalPager
                />
              ) : (
                <div className="w-full max-w-sm rounded-2xl overflow-hidden border border-white/10">
                  <SafeImage
                    src="/src/assets/images/android_lab_device_hero_1796658458576.jpg"
                    alt="Android Development Lab preview"
                    fallbackVariant="android"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 6. Verified Achievement & Contact Invitation */}
      <section
        className="home-section-cta"
        style={{
          background: 'var(--bg-section-cta)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-7 sm:py-9 lg:py-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div
              className="lg:col-span-6 rounded-2xl border p-5 sm:p-6 flex flex-col justify-between"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div>
                <div className="flex items-center gap-2 text-xs sm:text-[13px] font-semibold mb-2.5" style={{ color: 'var(--accent-primary)' }}>
                  <Award className="w-4 h-4" aria-hidden="true" />
                  <span>{headings.homeAchievementEyebrow}</span>
                </div>
                <h3 className="font-display text-2xl sm:text-[26px] font-bold mb-2 text-balance" style={{ color: 'var(--text-primary)' }}>
                  {achievements[0]?.title || 'First Prize — University Internal Hackathon'}
                </h3>
                <p className="text-[15px] sm:text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {achievements[0]?.description}
                </p>
              </div>
              <div className="pt-4 mt-4 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                <Link
                  to="/achievements"
                  className="inline-flex items-center gap-1.5 text-sm sm:text-[15px] font-semibold hover:underline"
                  style={{ color: 'var(--accent-primary)' }}
                >
                  Achievements & Certifications <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div
              className="lg:col-span-6 rounded-2xl border p-5 sm:p-6 flex flex-col justify-between"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div>
                <div className="flex items-center gap-2 text-xs sm:text-[13px] font-semibold mb-2.5" style={{ color: 'var(--accent-primary)' }}>
                  <Layers className="w-4 h-4" aria-hidden="true" />
                  <span>{headings.homeContactEyebrow}</span>
                </div>
                <h3 className="font-display text-2xl sm:text-[26px] font-bold mb-2 text-balance" style={{ color: 'var(--text-primary)' }}>
                  {headings.homeContactHeading}
                </h3>
                <p className="text-[15px] sm:text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Connect directly via verified LinkedIn or GitHub profiles, or leave a note through the contact page.
                </p>
              </div>
              <div className="pt-4 mt-4 border-t flex flex-wrap items-center gap-4" style={{ borderColor: 'var(--border-hairline)' }}>
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm sm:text-[15px] font-semibold whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-contrast)',
                  }}
                >
                  Get in Touch <ArrowRight className="w-4 h-4" />
                </Link>
                {isSafeHref(socialLinks.github) && (
                  <a
                    href={socialLinks.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm sm:text-[15px] font-medium hover:underline inline-flex items-center gap-1"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    GitHub <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                )}
                {isSafeHref(socialLinks.linkedin) && (
                  <a
                    href={socialLinks.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm sm:text-[15px] font-medium hover:underline inline-flex items-center gap-1"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    LinkedIn <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </PageTransition>
  );
}
