import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BadgeCheck,
  ExternalLink,
  Eye,
  FileText,
  Linkedin,
  RefreshCw,
  ShieldCheck,
  Trophy,
  X,
} from 'lucide-react';
import { DEFAULT_SECTION_HEADINGS } from '../../data/initialPortfolio.ts';
import { usePortfolio } from '../../context/PortfolioContext.tsx';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.ts';
import { PageTransition } from '../../components/ui/MotionPrimitives.tsx';
import { SafeImage } from '../../components/ui/SafeImage.tsx';
import { IssuerLogoMark, inferCertificationTrack } from '../../components/credentials/IssuerIdentity.tsx';
import { apiUrl } from '../../utils/apiUrl.ts';
import { isSafeHref } from '../../utils/colorContrast.ts';

const DEFAULT_LINKEDIN_URL = 'https://www.linkedin.com/in/akulsharma22/';

function isPdfMedia(url?: string): boolean {
  if (!url) return false;
  const cleaned = url.trim().toLowerCase();
  return cleaned.startsWith('data:application/pdf') || /\.pdf(\?|#|$)/i.test(cleaned);
}

interface MediaPreviewModalState {
  title: string;
  subtitle: string;
  url: string;
}

function CertificateImageBlock({
  certName,
  issuer,
  primaryUrl,
  fallbackUrl,
  onOpenPreview,
}: {
  certName: string;
  issuer: string;
  primaryUrl: string;
  fallbackUrl: string;
  onOpenPreview: (modal: MediaPreviewModalState) => void;
}) {
  const [useFallback, setUseFallback] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const activeUrl = !useFallback && primaryUrl ? primaryUrl : fallbackUrl;

  useEffect(() => {
    setUseFallback(false);
    setLoaded(false);
    setFailed(false);
  }, [primaryUrl, fallbackUrl]);

  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    if (img.complete) {
      if (img.naturalWidth > 0) {
        setLoaded(true);
      } else if (!useFallback && fallbackUrl && fallbackUrl !== activeUrl) {
        setUseFallback(true);
      } else {
        setFailed(true);
      }
    }
  }, [activeUrl, fallbackUrl, useFallback]);

  if (!activeUrl || failed) {
    return (
      <div
        className="mt-2 rounded-xl border px-4 py-5 flex items-center gap-3 text-xs"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-muted)',
        }}
      >
        <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Preview unavailable. Use View Certificate below to open this credential.</span>
      </div>
    );
  }

  return (
    <div className="pt-2">
      <button
        type="button"
        onClick={() =>
          onOpenPreview({
            title: certName,
            subtitle: issuer,
            url: activeUrl,
          })
        }
        aria-label={`View full certificate image for ${certName}`}
        className="w-full rounded-xl border overflow-hidden block cursor-pointer group focus:outline-none focus-visible:ring-2 relative min-h-[140px]"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        {!loaded && (
          <div
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center animate-pulse"
            style={{ backgroundColor: 'var(--bg-surface-elevated)' }}
          >
            <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              Loading certificate preview...
            </span>
          </div>
        )}
        <img
          ref={imgRef}
          src={activeUrl}
          alt={`${certName} certificate`}
          loading="eager"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => {
            if (!useFallback && fallbackUrl && fallbackUrl !== activeUrl) {
              setUseFallback(true);
              setLoaded(false);
            } else {
              setFailed(true);
            }
          }}
          className={`w-full h-auto max-h-72 object-contain mx-auto p-2 transition-all duration-200 group-hover:scale-[1.01] ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </button>
    </div>
  );
}

export function AchievementsPage() {
  const { portfolio, loading, error, refreshPortfolio } = usePortfolio();
  const { achievements, certifications, socialLinks, siteSettings, profile } = portfolio;
  const headings = { ...DEFAULT_SECTION_HEADINGS, ...siteSettings.sectionHeadings };

  const [previewMedia, setPreviewMedia] = useState<MediaPreviewModalState | null>(null);

  useDocumentMeta({
    title: `Achievements & Certifications — ${profile.displayName}`,
    description: `Achievements and certifications of ${profile.displayName}, including hackathon milestones and verified technical credentials.`,
  });

  useEffect(() => {
    if (!previewMedia) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPreviewMedia(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [previewMedia]);

  const publishedAchievements = useMemo(
    () =>
      [...(achievements ?? [])]
        .filter((item) => item.status === 'published')
        .sort((a, b) => (a.featured ? 0 : 1) - (b.featured ? 0 : 1) || a.orderIndex - b.orderIndex),
    [achievements]
  );

  const featuredCertifications = useMemo(
    () =>
      [...(certifications ?? [])]
        .filter((cert) => cert.status === 'published' && cert.featured !== false)
        .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0)),
    [certifications]
  );

  const linkedinUrl = isSafeHref(socialLinks.linkedin) ? socialLinks.linkedin : DEFAULT_LINKEDIN_URL;

  return (
    <PageTransition>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20 space-y-16 sm:space-y-20">
        {/* Page Header */}
        <header className="max-w-3xl space-y-4">
          <p className="text-xs font-semibold tracking-wide" style={{ color: 'var(--accent-primary)' }}>
            Milestones &amp; Credentials
          </p>
          <h1
            className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-balance"
            style={{ color: 'var(--text-primary)' }}
          >
            {headings.achievementsPageHeading}
          </h1>
          <p className="text-base sm:text-lg leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Every milestone represents an opportunity to learn, build, and grow. Here&apos;s a collection of
            achievements and certifications from my journey so far.
          </p>
        </header>

        {error && (
          <div
            role="alert"
            className="rounded-2xl border px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void refreshPortfolio()}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer self-start sm:self-auto"
              style={{ borderColor: 'var(--border-hairline)', color: 'var(--accent-primary)' }}
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        )}

        {/* Section 1: Achievements */}
        <section aria-labelledby="achievements-heading" className="space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--accent-primary)' }}>
              <Award className="w-4 h-4" aria-hidden="true" />
              <span>Recognitions &amp; Milestones</span>
            </div>
            <h2
              id="achievements-heading"
              className="font-display text-3xl font-bold tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              {headings.achievementsSectionHeading}
            </h2>
          </div>

          {loading && publishedAchievements.length === 0 ? (
            <div
              className="rounded-2xl border p-8 h-44 animate-pulse"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            />
          ) : publishedAchievements.length === 0 ? (
            <div
              className="rounded-2xl border p-8 text-sm leading-relaxed"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-secondary)',
              }}
            >
              No achievements published yet. Add verified milestones from the Admin Console when ready.
            </div>
          ) : (
            <div className="space-y-5">
              {publishedAchievements.map((item, idx) => {
                const isFeaturedCard = item.featured === true || (idx === 0 && item.featured !== false);
                const hasMedia = Boolean(item.mediaUrl && isSafeHref(item.mediaUrl));
                const mediaIsPdf = isPdfMedia(item.mediaUrl);
                const hasExternalUrl = Boolean(item.externalUrl && isSafeHref(item.externalUrl));

                const metadataParts = [
                  item.category ? item.category : null,
                  item.dateLabel?.trim() ? item.dateLabel.trim() : null,
                ].filter(Boolean);

                return (
                  <article
                    key={item.id}
                    className={`rounded-2xl border p-6 sm:p-8 lg:p-10 transition-colors ${
                      isFeaturedCard ? 'shadow-sm' : ''
                    }`}
                    style={{
                      backgroundColor: isFeaturedCard ? 'var(--bg-surface-elevated)' : 'var(--bg-surface)',
                      borderColor: isFeaturedCard ? 'var(--accent-primary)' : 'var(--border-hairline)',
                    }}
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                      <div className={`${hasMedia ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-4`}>
                        <div className="flex items-start gap-4">
                          <div
                            className="w-12 h-12 rounded-xl border flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: isFeaturedCard ? 'var(--accent-tint)' : 'var(--bg-canvas)',
                              borderColor: isFeaturedCard ? 'var(--accent-primary)' : 'var(--border-hairline)',
                              color: 'var(--accent-primary)',
                            }}
                          >
                            {isFeaturedCard ? (
                              <Trophy className="w-6 h-6" aria-hidden="true" />
                            ) : (
                              <Award className="w-5 h-5" aria-hidden="true" />
                            )}
                          </div>

                          <div className="min-w-0 space-y-1.5">
                            {metadataParts.length > 0 && (
                              <p
                                className="font-mono-tabular text-xs font-semibold tracking-wide"
                                style={{ color: 'var(--accent-primary)' }}
                              >
                                {metadataParts.join(' · ')}
                              </p>
                            )}
                            <h3
                              className="font-display text-2xl sm:text-3xl font-bold tracking-tight leading-snug"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {item.title}
                            </h3>
                            {item.issuerOrContext?.trim() && (
                              <p className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
                                {item.issuerOrContext.trim()}
                              </p>
                            )}
                          </div>
                        </div>

                        {item.description?.trim() && (
                          <p
                            className="text-sm sm:text-base leading-relaxed max-w-3xl"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {item.description.trim()}
                          </p>
                        )}

                        {(hasExternalUrl || (hasMedia && mediaIsPdf)) && (
                          <div className="flex flex-wrap items-center gap-3 pt-1">
                            {hasMedia && mediaIsPdf && (
                              <a
                                href={item.mediaUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-xs font-semibold hover:opacity-90"
                                style={{
                                  backgroundColor: 'var(--bg-canvas)',
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--text-primary)',
                                }}
                              >
                                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                                View Document
                                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                              </a>
                            )}

                            {hasExternalUrl && (
                              <a
                                href={item.externalUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold hover:opacity-90"
                                style={{
                                  backgroundColor: 'var(--accent-primary)',
                                  color: 'var(--accent-contrast)',
                                }}
                              >
                                View Reference
                                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                              </a>
                            )}
                          </div>
                        )}
                      </div>

                      {hasMedia && !mediaIsPdf && item.mediaUrl && (
                        <div className="lg:col-span-4 space-y-2">
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewMedia({
                                title: item.title,
                                subtitle: item.issuerOrContext || item.category,
                                url: item.mediaUrl as string,
                              })
                            }
                            className="w-full rounded-xl border overflow-hidden aspect-[4/3] block cursor-pointer group focus:outline-none focus:ring-2"
                            style={{
                              backgroundColor: 'var(--bg-canvas)',
                              borderColor: 'var(--border-hairline)',
                            }}
                            aria-label={`View image for ${item.title}`}
                          >
                            <SafeImage
                              src={item.mediaUrl}
                              alt={item.title}
                              className="w-full h-full object-contain p-2 transition-transform duration-200 group-hover:scale-[1.02]"
                            />
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 2: Featured Certifications */}
        {siteSettings.showCertificationsSection && (
          <section
            id="certifications"
            aria-labelledby="certifications-heading"
            className="scroll-mt-20 space-y-6 pt-10 border-t"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="space-y-2 max-w-3xl">
              <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--accent-primary)' }}>
                <BadgeCheck className="w-4 h-4" aria-hidden="true" />
                <span>Verified Credentials</span>
              </div>
              <h2
                id="certifications-heading"
                className="font-display text-3xl font-bold tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                {headings.certificationsSectionHeading}
              </h2>
              <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                A collection of certifications, learning milestones, and achievements that reflect my commitment to continuous learning and technical growth.
              </p>
            </div>

            {loading && featuredCertifications.length === 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[0, 1, 2].map((slot) => (
                  <div
                    key={slot}
                    className="rounded-2xl border p-6 h-56 animate-pulse"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  />
                ))}
              </div>
            ) : featuredCertifications.length === 0 ? (
              <div
                className="rounded-2xl border p-8 sm:p-10 space-y-2"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <h3 className="font-display text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                  No featured certifications selected right now
                </h3>
                <p className="text-sm max-w-2xl leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Published certifications marked as featured in the Admin Console will appear here automatically.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {featuredCertifications.map((cert) => {
                  const hasVerifyUrl = Boolean(cert.verificationUrl && isSafeHref(cert.verificationUrl));
                  const hasCertificateFile = Boolean(cert.certificateImageUrl && isSafeHref(cert.certificateImageUrl));
                  const fileIsPdf = isPdfMedia(cert.certificateImageUrl);
                  const resolvedLinkImg =
                    cert.resolvedImageUrl &&
                    isSafeHref(cert.resolvedImageUrl) &&
                    !isPdfMedia(cert.resolvedImageUrl)
                      ? cert.resolvedImageUrl
                      : '';
                  const generatedPdfPreview =
                    cert.pdfPreviewUrl &&
                    isSafeHref(cert.pdfPreviewUrl) &&
                    !isPdfMedia(cert.pdfPreviewUrl)
                      ? cert.pdfPreviewUrl
                      : '';
                  const uploadedImage =
                    hasCertificateFile && !fileIsPdf ? cert.certificateImageUrl : '';
                  const pdfFallbackImg = generatedPdfPreview || uploadedImage;
                  const primaryPreviewImg = resolvedLinkImg || pdfFallbackImg;
                  const trackLabel = inferCertificationTrack(cert);
                  const hasIssueDate = Boolean(cert.issueDate?.trim());
                  const hasCredentialId = Boolean(cert.credentialId?.trim());

                  return (
                    <article
                      key={cert.id}
                      className="group rounded-2xl border overflow-hidden flex flex-col justify-between transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md border-[var(--border-hairline)] hover:border-[var(--border-strong)]"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                      }}
                    >
                      <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                        <div className="space-y-4">
                          {/* Issuer identity row */}
                          <div
                            className="pb-3.5 border-b flex items-center gap-3 min-w-0"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            <div
                              className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: 'var(--accent-tint)',
                                borderColor: 'var(--border-hairline)',
                                color: 'var(--accent-primary)',
                              }}
                            >
                              <IssuerLogoMark organization={cert.issuingOrganization} className="w-5 h-5" />
                            </div>
                            <div className="min-w-0 space-y-0.5">
                              <p
                                className="text-xs font-semibold truncate"
                                style={{ color: 'var(--text-primary)' }}
                              >
                                {cert.issuingOrganization.trim()}
                              </p>
                              <p className="text-xs font-medium truncate">
                                <span style={{ color: 'var(--accent-primary)' }}>{trackLabel}</span>
                                {hasIssueDate && (
                                  <>
                                    <span className="mx-1.5" style={{ color: 'var(--text-muted)' }} aria-hidden="true">
                                      ·
                                    </span>
                                    <span style={{ color: 'var(--text-muted)' }}>{cert.issueDate.trim()}</span>
                                  </>
                                )}
                              </p>
                            </div>
                          </div>

                          {/* Certification title & credential metadata */}
                          <div className="space-y-2.5">
                            <h3
                              className="font-display text-lg sm:text-xl font-bold leading-snug tracking-tight"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {cert.name}
                            </h3>

                            {hasCredentialId && (
                              <p className="text-xs font-mono-tabular break-all">
                                <span style={{ color: 'var(--text-muted)' }}>Credential ID: </span>
                                <span className="font-medium" style={{ color: 'var(--text-secondary)' }}>
                                  {cert.credentialId.trim()}
                                </span>
                              </p>
                            )}

                            {hasCertificateFile && fileIsPdf && !pdfFallbackImg && (
                              <p
                                className="text-xs font-medium inline-flex items-center gap-1.5"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>PDF certificate attached</span>
                              </p>
                            )}

                            {(primaryPreviewImg || hasVerifyUrl || hasCertificateFile) && (
                              <CertificateImageBlock
                                certName={cert.name}
                                issuer={cert.issuingOrganization}
                                primaryUrl={resolvedLinkImg}
                                fallbackUrl={pdfFallbackImg}
                                onOpenPreview={setPreviewMedia}
                              />
                            )}
                          </div>
                        </div>

                        {(hasVerifyUrl || hasCertificateFile) && (
                          <div
                            className="pt-4 border-t flex flex-wrap items-center gap-2.5"
                            style={{ borderColor: 'var(--border-hairline)' }}
                          >
                            <a
                              href={apiUrl(`/api/certificates/${encodeURIComponent(cert.id)}/view`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
                              style={{
                                backgroundColor: 'var(--accent-primary)',
                                color: 'var(--accent-contrast)',
                              }}
                            >
                              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>View Certificate</span>
                              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            </a>

                            {hasCertificateFile && !fileIsPdf && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewMedia({
                                    title: cert.name,
                                    subtitle: cert.issuingOrganization,
                                    url: cert.certificateImageUrl,
                                  })
                                }
                                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer hover:opacity-90 transition-opacity whitespace-nowrap"
                                style={{
                                  backgroundColor: 'var(--bg-surface-elevated)',
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--text-primary)',
                                }}
                              >
                                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>View Uploaded File</span>
                              </button>
                            )}

                            {hasVerifyUrl && hasCertificateFile && fileIsPdf && (
                              <a
                                href={cert.certificateImageUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
                                style={{
                                  backgroundColor: 'var(--bg-surface-elevated)',
                                  borderColor: 'var(--border-hairline)',
                                  color: 'var(--text-primary)',
                                }}
                              >
                                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Open PDF</span>
                                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Section 3: Other Certifications — LinkedIn */}
        <section
          id="other-certifications"
          aria-labelledby="other-certifications-heading"
          className="rounded-2xl border p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="space-y-2 max-w-2xl">
            <h2
              id="other-certifications-heading"
              className="font-display text-2xl font-bold tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              {headings.otherCertificationsHeading}
            </h2>
            <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              Explore my additional certifications, courses, and learning accomplishments on LinkedIn.
            </p>
          </div>

          <a
            href={linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border text-sm font-semibold shrink-0 hover:opacity-90 transition-opacity"
            style={{
              backgroundColor: 'var(--bg-surface-elevated)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
          >
            <Linkedin className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
            <span>View All Certifications on LinkedIn</span>
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
        </section>
      </div>

      {/* Accessible Certificate / Achievement Media Lightbox */}
      {previewMedia && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Preview of ${previewMedia.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75"
          onClick={() => setPreviewMedia(null)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl border overflow-hidden shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-5 py-4 border-b flex items-center justify-between gap-4"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="min-w-0">
                <p className="text-xs font-medium truncate" style={{ color: 'var(--accent-primary)' }}>
                  {previewMedia.subtitle}
                </p>
                <h3 className="font-display text-base sm:text-lg font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                  {previewMedia.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewMedia(null)}
                aria-label="Close certificate preview"
                className="p-2 rounded-lg border cursor-pointer shrink-0"
                style={{
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div
              className="p-4 sm:p-6 max-h-[75vh] overflow-auto flex items-center justify-center"
              style={{ backgroundColor: 'var(--bg-canvas)' }}
            >
              <img
                src={previewMedia.url}
                alt={previewMedia.title}
                className="max-w-full max-h-[65vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </PageTransition>
  );
}
