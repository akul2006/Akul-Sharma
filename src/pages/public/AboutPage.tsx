import React from 'react';
import { Compass, GraduationCap, Lightbulb, Milestone } from 'lucide-react';
import { DEFAULT_JOURNEY_STAGES, DEFAULT_SECTION_HEADINGS } from '../../data/initialPortfolio.ts';
import { usePortfolio } from '../../context/PortfolioContext.tsx';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.ts';
import { PageTransition, RevealBlock } from '../../components/ui/MotionPrimitives.tsx';
import { SafeImage } from '../../components/ui/SafeImage.tsx';
import { SkillGroupGrid } from '../../components/shared/SkillGroupGrid.tsx';

export function AboutPage() {
  const { portfolio } = usePortfolio();
  const { profile, hero, education, skills, learningInterests, siteSettings } = portfolio;
  const headings = { ...DEFAULT_SECTION_HEADINGS, ...siteSettings.sectionHeadings };

  useDocumentMeta({
    title: `About — ${profile.displayName}`,
    description: `Personal background, education at Ratan Tata Maharashtra State Skills University (RT-MSSU), development journey, and technology stack of ${profile.displayName} (${siteSettings.tagline}).`,
  });

  const universityEducation = education.filter(
    (e) => (e.recordType ?? 'university') === 'university'
  );
  const currentEdu =
    universityEducation.find((e) => e.isCurrent) ?? universityEducation[0];
  const otherEducation = education.filter((e) => e.id !== currentEdu?.id);
  const journeyStages =
    profile.biography.journeyStages && profile.biography.journeyStages.length > 0
      ? profile.biography.journeyStages
      : DEFAULT_JOURNEY_STAGES;
  const visibleLearningInterests = (learningInterests ?? [])
    .filter((item) => item.published === true)
    .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));

  const approachParagraphs = (profile.biography.problemSolvingMindset || '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const learningGridClass =
    visibleLearningInterests.length === 1
      ? 'grid grid-cols-1 max-w-2xl gap-5'
      : visibleLearningInterests.length === 2
        ? 'grid grid-cols-1 md:grid-cols-2 gap-5'
        : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5';

  const portraitSrc = profile.profilePhotoUrl || hero.photoUrl;
  const portraitAlt = profile.profilePhotoAlt || hero.photoAlt || profile.displayName;

  return (
    <PageTransition>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pb-12 sm:pb-16 lg:pb-20 overflow-x-clip">
        {/* 1. Initial Viewport: Prominent Circular Photograph + Introductory Paragraph Only */}
        <section
          className="min-h-[calc(100svh-4rem)] flex items-center py-10 sm:py-12 lg:py-14 border-b"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <h1 className="sr-only">About {profile.displayName}</h1>

          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-14 items-center">
            <div className="order-2 lg:order-1 lg:col-span-6 flex justify-center lg:justify-start">
              <p
                className="text-lg sm:text-xl lg:text-[22px] leading-[1.7] max-w-xl text-center lg:text-left whitespace-pre-line"
                style={{ color: 'var(--text-secondary)' }}
              >
                {profile.biography.introduction}
              </p>
            </div>

            <div className="order-1 lg:order-2 lg:col-span-6 flex items-center justify-center py-2">
              <div className="relative w-64 sm:w-72 md:w-80 lg:w-[360px] xl:w-[410px] aspect-square flex items-center justify-center shrink-0">
                {/* Outer theme-reactive atmospheric radial bloom */}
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
                  className="pointer-events-none absolute -inset-2.5 rounded-full blur-xl"
                  style={{
                    background:
                      'radial-gradient(circle, color-mix(in srgb, var(--accent-primary) 34%, transparent) 0%, transparent 72%)',
                  }}
                />
                {/* Prominent Circular Frame matching Homepage Portrait Treatment */}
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
                      src={portraitSrc}
                      alt={portraitAlt}
                      objectPosition={
                        !hero.photoObjectPosition || hero.photoObjectPosition === 'center top'
                          ? '50% 20%'
                          : hero.photoObjectPosition
                      }
                      fallbackVariant="portrait"
                      fallbackTitle={profile.displayName}
                      loading="eager"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Education & University Background (RT-MSSU & 60:40 Model) */}
        <section className="py-12 sm:py-16 border-b space-y-8" style={{ borderColor: 'var(--border-hairline)' }}>
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs sm:text-[13px] font-semibold" style={{ color: 'var(--accent-primary)' }}>
              <GraduationCap className="w-4 h-4" aria-hidden="true" />
              <span>Education & University</span>
            </div>
            <h2 className="font-display text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
              {headings.aboutEducationHeading}
            </h2>
          </div>

          {currentEdu && (
            <div
              className="rounded-2xl border p-6 sm:p-8 space-y-7"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-3">
                  <p className="text-xs font-medium" style={{ color: 'var(--accent-primary)' }}>
                    {currentEdu.academicYear} {currentEdu.isCurrent ? '· Active Undergraduate Program' : ''}
                  </p>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
                    {currentEdu.degree} in {currentEdu.branch}
                  </h3>
                  <p className="text-base font-medium" style={{ color: 'var(--text-primary)' }}>
                    {currentEdu.institution}
                  </p>
                  <p className="text-sm sm:text-base leading-relaxed pt-1 whitespace-pre-line" style={{ color: 'var(--text-secondary)' }}>
                    {profile.biography.academicBackground}
                  </p>
                </div>

                {/* Verified Academic Standing Metrics */}
                <div className="lg:col-span-5 grid grid-cols-2 gap-4">
                  <div
                    className="rounded-xl border p-5"
                    style={{
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                      Current CGPA
                    </p>
                    <p className="font-mono-tabular text-2xl sm:text-3xl font-bold mt-1.5" style={{ color: 'var(--text-primary)' }}>
                      {currentEdu.cgpa || '—'}
                    </p>
                  </div>
                  <div
                    className="rounded-xl border p-5"
                    style={{
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                      Latest SGPA
                    </p>
                    <p className="font-mono-tabular text-2xl sm:text-3xl font-bold mt-1.5" style={{ color: 'var(--text-primary)' }}>
                      {currentEdu.sgpa || '—'}
                    </p>
                  </div>

                  {/* 60:40 Learning Model Visual Highlight */}
                  <div
                    className="col-span-2 rounded-xl border p-5 space-y-3"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold" style={{ color: 'var(--accent-primary)' }}>
                        RT-MSSU 60:40 Learning Model
                      </span>
                      <span className="text-xs font-mono-tabular" style={{ color: 'var(--text-muted)' }}>
                        60% Practical · 40% Theory
                      </span>
                    </div>

                    <div
                      className="h-2.5 w-full rounded-full overflow-hidden flex border"
                      style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface-elevated)' }}
                      role="img"
                      aria-label="60 percent practical skill development and 40 percent academic foundations"
                    >
                      <div style={{ width: '60%', backgroundColor: 'var(--accent-primary)' }} />
                      <div style={{ width: '40%', backgroundColor: 'var(--bg-subtle)' }} />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs leading-relaxed">
                      <div>
                        <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                          60% Skill & Practical Training
                        </p>
                        <p style={{ color: 'var(--text-muted)' }}>
                          Hands-on labs, industry-oriented application, and applied building.
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                          40% Academic Foundations
                        </p>
                        <p style={{ color: 'var(--text-muted)' }}>
                          Core computer technology theory and structured engineering concepts.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {otherEducation.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {otherEducation.map((edu) => {
                const isBoard = edu.recordType === 'class10' || edu.recordType === 'class12';
                if (isBoard) {
                  const qualLabel = edu.recordType === 'class12' ? 'Class 12th Board' : 'Class 10th Board';
                  const hasMarks =
                    typeof edu.marksObtained === 'number' &&
                    typeof edu.maxMarks === 'number' &&
                    edu.maxMarks > 0;
                  const pct =
                    typeof edu.percentage === 'number'
                      ? edu.percentage
                      : hasMarks
                        ? Number((((edu.marksObtained as number) / (edu.maxMarks as number)) * 100).toFixed(2))
                        : null;
                  return (
                    <div
                      key={edu.id}
                      className="rounded-2xl border p-6 flex flex-col justify-between gap-4"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-xs font-semibold tracking-wide"
                            style={{ color: 'var(--accent-primary)' }}
                          >
                            {qualLabel}
                          </span>
                          {(edu.passingYear || edu.academicYear) && (
                            <span
                              className="text-xs font-mono-tabular"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {edu.passingYear || edu.academicYear}
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                          {edu.boardName || edu.degree}
                        </h3>
                        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                          {edu.institution}
                        </p>
                      </div>

                      {(hasMarks || pct !== null) && (
                        <div
                          className="pt-3.5 border-t grid grid-cols-2 gap-3"
                          style={{ borderColor: 'var(--border-hairline)' }}
                        >
                          {hasMarks && (
                            <div>
                              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                Marks
                              </p>
                              <p className="font-mono-tabular text-base font-semibold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                                {edu.marksObtained} / {edu.maxMarks}
                              </p>
                            </div>
                          )}
                          {pct !== null && (
                            <div>
                              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                Percentage
                              </p>
                              <p className="font-mono-tabular text-base font-semibold mt-0.5" style={{ color: 'var(--accent-primary)' }}>
                                {pct}%
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                }

                return (
                  <div
                    key={edu.id}
                    className="rounded-2xl border p-6 flex flex-col justify-between gap-3"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div>
                      <p className="text-xs font-medium" style={{ color: 'var(--accent-primary)' }}>
                        {edu.academicYear}
                      </p>
                      <h3 className="font-display text-xl font-semibold mt-1" style={{ color: 'var(--text-primary)' }}>
                        {edu.degree} — {edu.branch}
                      </h3>
                      <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {edu.institution}
                      </p>
                      {edu.notes && (
                        <p className="text-sm mt-2" style={{ color: 'var(--text-secondary)' }}>
                          {edu.notes}
                        </p>
                      )}
                    </div>
                    {(edu.cgpa || edu.sgpa) && (
                      <p className="text-xs font-mono-tabular" style={{ color: 'var(--text-secondary)' }}>
                        {edu.cgpa ? `CGPA ${edu.cgpa}` : ''} {edu.cgpa && edu.sgpa ? '·' : ''} {edu.sgpa ? `SGPA ${edu.sgpa}` : ''}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 3. Chronological Development Journey (6 Stages) */}
        <section className="py-12 sm:py-16 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
          <RevealBlock className="space-y-8">
            <div className="max-w-2xl space-y-2">
              <div className="flex items-center gap-2 text-xs sm:text-[13px] font-semibold" style={{ color: 'var(--accent-primary)' }}>
                <Milestone className="w-4 h-4" aria-hidden="true" />
                <span>Chronological Story</span>
              </div>
              <h2 className="font-display text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
                {headings.aboutJourneyHeading}
              </h2>
              <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                How curiosity grew into formal Computer Technology study, hands-on engineering builds, and continued growth.
              </p>
            </div>

            <ol className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {journeyStages.map((stage) => (
                <li
                  key={stage.id}
                  className="rounded-2xl border p-6 flex flex-col gap-2.5"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <span className="font-mono-tabular text-xs font-semibold" style={{ color: 'var(--accent-primary)' }}>
                    {stage.stageLabel}
                  </span>
                  <h3 className="font-display text-xl font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
                    {stage.title}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {stage.description}
                  </p>
                </li>
              ))}
            </ol>
          </RevealBlock>
        </section>

        {/* 4. How I Approach Work & Future Direction */}
        <section className="py-12 sm:py-16 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div
              className="lg:col-span-7 rounded-2xl border p-6 sm:p-8 space-y-4"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="flex items-start sm:items-center gap-2 text-xs sm:text-[13px] font-semibold" style={{ color: 'var(--accent-primary)' }}>
                <Lightbulb className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                <span>Learning by understanding, experimenting, and improving.</span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
                {headings.aboutApproachHeading}
              </h2>
              <div className="space-y-3">
                {approachParagraphs.map((paragraph, idx) => (
                  <p key={idx} className="text-sm sm:text-base leading-relaxed whitespace-pre-line" style={{ color: 'var(--text-secondary)' }}>
                    {paragraph}
                  </p>
                ))}
              </div>
            </div>

            <div
              className="lg:col-span-5 rounded-2xl border p-6 sm:p-8 space-y-5 flex flex-col justify-between"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <div className="space-y-3">
                <p className="text-xs sm:text-[13px] font-semibold" style={{ color: 'var(--accent-primary)' }}>
                  Focus & Direction
                </p>
                <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  {headings.aboutInterestsHeading}
                </h2>
                <p className="text-sm leading-relaxed whitespace-pre-line" style={{ color: 'var(--text-secondary)' }}>
                  {profile.biography.technologyInterests}
                </p>
              </div>
              <p
                className="text-sm leading-relaxed pt-4 border-t whitespace-pre-line"
                style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-secondary)' }}
              >
                {profile.biography.futureAmbitions}
              </p>
            </div>
          </div>
        </section>

        {/* 5. Currently Exploring (Generic Intro + Dynamic Admin-Editable Learning Interests) */}
        <section className="py-12 sm:py-16 border-b space-y-7" style={{ borderColor: 'var(--border-hairline)' }}>
          <div className="max-w-3xl space-y-3">
            <div className="flex items-center gap-2 text-xs sm:text-[13px] font-semibold" style={{ color: 'var(--accent-primary)' }}>
              <Compass className="w-4 h-4" aria-hidden="true" />
              <span>Continuous Learning</span>
            </div>
            <h2 className="font-display text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
              {headings.aboutExploringHeading}
            </h2>
            <p className="text-sm sm:text-base leading-relaxed whitespace-pre-line" style={{ color: 'var(--text-secondary)' }}>
              {profile.biography.currentLearningGoals}
            </p>
          </div>

          {visibleLearningInterests.length > 0 && (
            <div className={learningGridClass}>
              {visibleLearningInterests.map((interest) => (
                <div
                  key={interest.id}
                  className="rounded-2xl border p-5 sm:p-6 space-y-2"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <h3 className="font-display text-lg font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
                    {interest.title}
                  </h3>
                  {interest.description && (
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {interest.description}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 6. Technology Stack (CMS-Driven, No Android Lab Link Here) */}
        <section className="pt-12 sm:pt-16 space-y-8">
          <div className="space-y-2">
            <p className="text-xs sm:text-[13px] font-semibold" style={{ color: 'var(--accent-primary)' }}>
              Capabilities
            </p>
            <h2 className="font-display text-3xl font-bold" style={{ color: 'var(--text-primary)' }}>
              {headings.aboutTechStackHeading}
            </h2>
          </div>

          <SkillGroupGrid skills={skills} />
        </section>
      </div>
    </PageTransition>
  );
}
