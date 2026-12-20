import React, { useState } from 'react';
import { ArrowUpRight, CheckCircle2, Info, Mail, Send } from 'lucide-react';
import { DEFAULT_SECTION_HEADINGS } from '../../data/initialPortfolio.ts';
import { usePortfolio } from '../../context/PortfolioContext.tsx';
import { useDocumentMeta } from '../../hooks/useDocumentMeta.ts';
import { portfolioService } from '../../services/dataProvider.ts';
import { PageTransition } from '../../components/ui/MotionPrimitives.tsx';
import { isSafeHref } from '../../utils/colorContrast.ts';

export function ContactPage() {
  const { portfolio, persistenceMode } = usePortfolio();
  const { profile, socialLinks, siteSettings } = portfolio;
  const headings = { ...DEFAULT_SECTION_HEADINGS, ...siteSettings.sectionHeadings };

  useDocumentMeta({
    title: `Contact — ${profile.displayName}`,
    description: `Connect with ${profile.displayName} via LinkedIn, GitHub, or send an inquiry.`,
  });

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const result = await portfolioService.submitContactInquiry({
        name,
        email,
        subject,
        message,
      });
      setFeedback({ type: 'success', text: result.message });
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to send message.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageTransition>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20">
        <header className="max-w-3xl space-y-4 mb-12">
          <p className="text-xs font-semibold tracking-wide" style={{ color: 'var(--accent-primary)' }}>
            Direct Connection
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-balance" style={{ color: 'var(--text-primary)' }}>
            {headings.contactPageHeading}
          </h1>
          <p className="text-base sm:text-lg leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Open to conversations with recruiters, startup founders, engineering peers, and collaborators interested in software engineering, AI workflows, and Android development.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Verified Social & Email Channels */}
          <div className="lg:col-span-5 space-y-5">
            <div
              className="rounded-2xl border p-6 space-y-4"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <h2 className="font-display text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                {headings.contactChannelsHeading}
              </h2>

              <div className="space-y-3">
                {isSafeHref(socialLinks.linkedin) && (
                  <a
                    href={socialLinks.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-4 rounded-xl border transition-colors hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div>
                      <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                        LinkedIn
                      </p>
                      <p className="text-sm font-semibold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                        linkedin.com/in/akulsharma22
                      </p>
                    </div>
                    <ArrowUpRight className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                  </a>
                )}

                {isSafeHref(socialLinks.github) && (
                  <a
                    href={socialLinks.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-4 rounded-xl border transition-colors hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--bg-surface-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div>
                      <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                        GitHub
                      </p>
                      <p className="text-sm font-semibold mt-0.5" style={{ color: 'var(--text-primary)' }}>
                        github.com/akul2006
                      </p>
                    </div>
                    <ArrowUpRight className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                  </a>
                )}

                <div
                  className="flex items-center justify-between p-4 rounded-xl border"
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div>
                    <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                      Email
                    </p>
                    {socialLinks.email ? (
                      <a
                        href={`mailto:${socialLinks.email}`}
                        className="text-sm font-semibold mt-0.5 hover:underline block"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {socialLinks.email}
                      </a>
                    ) : (
                      <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        Not configured yet (editable in Admin)
                      </p>
                    )}
                  </div>
                  <Mail className="w-4 h-4" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
                </div>
              </div>
            </div>

            {persistenceMode === 'prototype-local' && (
              <div
                className="rounded-2xl border p-5 flex items-start gap-3 text-xs leading-relaxed"
                style={{
                  backgroundColor: 'var(--accent-tint)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Info className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
                <div>
                  <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Contact Form Prototype Mode
                  </p>
                  <p className="mt-1">{siteSettings.contactFormNote}</p>
                </div>
              </div>
            )}
          </div>

          {/* Contact Form */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl border p-6 sm:p-8 space-y-5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <h2 className="font-display text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
                Send a Message
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="contact-name" className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    Your Name
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Jane Doe"
                    className="w-full h-11 px-3.5 rounded-lg border text-sm"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="contact-email" className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    Email Address
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full h-11 px-3.5 rounded-lg border text-sm"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-subject" className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Subject
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Collaboration, engineering role, or project inquiry"
                  className="w-full h-11 px-3.5 rounded-lg border text-sm"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-message" className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  Message
                </label>
                <textarea
                  id="contact-message"
                  required
                  minLength={10}
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share context about your team, idea, or inquiry..."
                  className="w-full p-3.5 rounded-lg border text-sm resize-y"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              {feedback && (
                <div
                  role="status"
                  className="rounded-xl border p-4 flex items-start gap-2.5 text-sm"
                  style={{
                    backgroundColor: feedback.type === 'success' ? 'var(--accent-tint)' : 'rgba(220, 38, 38, 0.08)',
                    borderColor: feedback.type === 'success' ? 'var(--accent-primary)' : '#DC2626',
                    color: 'var(--text-primary)',
                  }}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: feedback.type === 'success' ? 'var(--accent-primary)' : '#DC2626' }} />
                  <span>{feedback.text}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold disabled:opacity-60 cursor-pointer"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-contrast)',
                }}
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                {submitting ? 'Recording Inquiry...' : 'Submit Inquiry'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
