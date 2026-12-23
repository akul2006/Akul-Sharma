import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowUpRight,
  Briefcase,
  CheckCircle2,
  Compass,
  GraduationCap,
  HelpCircle,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { isSafeHref } from '../../utils/colorContrast.ts';
import {
  VISITOR_MODE_OPTIONS,
  WELCOME_MESSAGE,
  WELCOME_SUGGESTED_PROMPTS,
  type AkulAiMessage,
  type CareerFitAssessment,
  type VisitorMode,
} from './akulAiTypes.ts';

interface AkulAiPanelProps {
  messages: AkulAiMessage[];
  visitorMode: VisitorMode;
  loading: boolean;
  error: string | null;
  lastFailedRequest: { text: string; mode: VisitorMode } | null;
  onChangeMode: (mode: VisitorMode) => void;
  onSendMessage: (text: string, modeOverride?: VisitorMode) => Promise<void>;
  onRetryLast: () => Promise<void>;
  onClearConversation: () => void;
  onClose: () => void;
}

function CareerFitCard({ fit }: { fit: CareerFitAssessment }) {
  const sections: Array<{
    title: string;
    items: string[];
    tone?: 'strong' | 'partial' | 'missing';
  }> = [
    { title: 'Strong Matches', items: fit.strongMatches, tone: 'strong' },
    { title: 'Partial Matches', items: fit.partialMatches, tone: 'partial' },
    { title: 'Missing or Unverified', items: fit.missingOrUnverified, tone: 'missing' },
    { title: 'Supporting Projects', items: fit.supportingProjects },
    { title: 'Relevant Achievements', items: fit.relevantAchievements },
    { title: 'Suggested Interview Discussion Points', items: fit.suggestedInterviewQuestions },
  ];

  return (
    <div
      className="mt-3 rounded-xl border p-3.5 space-y-3 text-xs"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        borderColor: 'var(--border-strong)',
        color: 'var(--text-primary)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-hairline)' }}>
        <span className="font-semibold flex items-center gap-1.5" style={{ color: 'var(--accent-primary)' }}>
          <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
          Career-Fit Assessment
        </span>
        <span
          className="px-2 py-0.5 rounded-full font-semibold text-[11px]"
          style={{
            backgroundColor: 'var(--accent-tint)',
            color: 'var(--accent-primary)',
          }}
        >
          {fit.alignmentLabel}
        </span>
      </div>

      <p className="leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        {fit.roleOverview}
      </p>

      {sections.map((sec) =>
        sec.items.length > 0 ? (
          <div key={sec.title} className="space-y-1">
            <p className="font-semibold text-[11px] tracking-wide" style={{ color: 'var(--text-primary)' }}>
              {sec.title}
            </p>
            <ul className="space-y-1">
              {sec.items.map((item, idx) => (
                <li key={idx} className="flex items-start gap-1.5 leading-snug" style={{ color: 'var(--text-secondary)' }}>
                  {sec.tone === 'strong' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
                  ) : sec.tone === 'missing' ? (
                    <HelpCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
                  ) : (
                    <span className="mt-1.5 w-1 h-1 rounded-full shrink-0" style={{ backgroundColor: 'var(--accent-primary)' }} aria-hidden="true" />
                  )}
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null
      )}

      <p
        className="pt-2 border-t text-[11px] italic leading-snug"
        style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-muted)' }}
      >
        {fit.indicativeScoreNote}
      </p>
    </div>
  );
}

export default function AkulAiPanel({
  messages,
  visitorMode,
  loading,
  error,
  lastFailedRequest,
  onChangeMode,
  onSendMessage,
  onRetryLast,
  onClearConversation,
  onClose,
}: AkulAiPanelProps) {
  const [draft, setDraft] = useState('');
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, loading, error]);

  useEffect(() => {
    textareaRef.current?.focus();
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || loading) return;
    setDraft('');
    await onSendMessage(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  const modeIcon = (id: VisitorMode) => {
    if (id === 'recruiter') return <Briefcase className="w-3 h-3" aria-hidden="true" />;
    if (id === 'academic') return <GraduationCap className="w-3 h-3" aria-hidden="true" />;
    return <Compass className="w-3 h-3" aria-hidden="true" />;
  };

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label="Akul AI Portfolio Assistant"
      className="fixed inset-0 sm:inset-auto sm:bottom-24 sm:right-7 z-50 w-full sm:w-[420px] md:w-[440px] h-[100dvh] sm:h-[min(640px,calc(100svh-8rem))] sm:rounded-2xl border shadow-2xl flex flex-col overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-strong)',
        color: 'var(--text-primary)',
      }}
    >
      {/* Header */}
      <header
        className="px-4 py-3.5 border-b space-y-2.5 shrink-0"
        style={{
          backgroundColor: 'var(--bg-surface-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--accent-primary)',
                color: 'var(--accent-contrast)',
              }}
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold leading-tight truncate">
                Akul AI
              </h2>
              <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                Portfolio Representative · Session-only memory
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClearConversation}
                aria-label="Clear conversation"
                title="Clear conversation"
                className="w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-colors hover:opacity-80"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Akul AI"
              title="Close Akul AI"
              className="w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-colors hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Visitor Mode Selector */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5" role="group" aria-label="Visitor mode">
          {VISITOR_MODE_OPTIONS.map((opt) => {
            const active = visitorMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeMode(opt.id)}
                title={opt.title}
                aria-pressed={active}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent-tint)' : 'var(--bg-surface)',
                  borderColor: active ? 'var(--accent-primary)' : 'var(--border-hairline)',
                  color: active ? 'var(--accent-primary)' : 'var(--text-secondary)',
                }}
              >
                {modeIcon(opt.id)}
                <span>{opt.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Conversation Scroll Area */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto px-4 py-4 space-y-4"
        style={{ backgroundColor: 'var(--bg-canvas)' }}
      >
        {/* Welcome State */}
        <div
          className="rounded-2xl rounded-tl-sm border p-4 space-y-3 text-sm"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <p className="whitespace-pre-line leading-relaxed" style={{ color: 'var(--text-primary)' }}>
            {WELCOME_MESSAGE}
          </p>

          {messages.length === 0 && (
            <div className="pt-1 flex flex-col gap-2">
              {WELCOME_SUGGESTED_PROMPTS.map((item) => (
                <button
                  key={item.mode}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    onChangeMode(item.mode);
                    void onSendMessage(item.prompt, item.mode);
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <span className="flex items-center gap-2">
                    <span style={{ color: 'var(--accent-primary)' }}>{modeIcon(item.mode)}</span>
                    <span>{item.label}</span>
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Message Bubbles */}
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} gap-2`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line break-words ${
                  isUser ? 'rounded-tr-sm' : 'rounded-tl-sm border'
                }`}
                style={
                  isUser
                    ? {
                        backgroundColor: 'var(--accent-primary)',
                        color: 'var(--accent-contrast)',
                      }
                    : {
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                      }
                }
              >
                <p>{msg.content}</p>
                {msg.careerFit && <CareerFitCard fit={msg.careerFit} />}
              </div>

              {/* Clickable Portfolio / External Links */}
              {!isUser && msg.relatedLinks && msg.relatedLinks.length > 0 && (
                <div className="max-w-[92%] flex flex-wrap gap-1.5">
                  {msg.relatedLinks.map((lnk) => {
                    const isExternal = lnk.kind === 'external' || lnk.url.startsWith('http');
                    if (isExternal) {
                      if (!isSafeHref(lnk.url)) return null;
                      return (
                        <a
                          key={`${msg.id}-${lnk.url}`}
                          href={lnk.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium hover:opacity-90"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--accent-primary)',
                          }}
                        >
                          <span>{lnk.label}</span>
                          <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                        </a>
                      );
                    }
                    return (
                      <Link
                        key={`${msg.id}-${lnk.url}`}
                        to={lnk.url}
                        onClick={() => {
                          if (window.innerWidth < 640) {
                            onClose();
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium hover:opacity-90"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--accent-primary)',
                        }}
                      >
                        <span>{lnk.label}</span>
                        <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                      </Link>
                    );
                  })}
                </div>
              )}

              {/* Suggested Follow-up Questions */}
              {!isUser && msg.suggestedQuestions && msg.suggestedQuestions.length > 0 && (
                <div className="max-w-[92%] flex flex-wrap gap-1.5 pt-0.5">
                  {msg.suggestedQuestions.map((q, idx) => (
                    <button
                      key={`${msg.id}-q-${idx}`}
                      type="button"
                      disabled={loading}
                      onClick={() => void onSendMessage(q)}
                      className="text-left px-2.5 py-1.5 rounded-xl border text-xs cursor-pointer transition-colors disabled:opacity-50"
                      style={{
                        backgroundColor: 'var(--bg-surface-elevated)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {/* Typing / Loading Indicator */}
        {loading && (
          <div className="flex items-start" aria-live="polite">
            <div
              className="rounded-2xl rounded-tl-sm border px-4 py-3 text-xs flex items-center gap-2"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-muted)',
              }}
            >
              <span className="flex gap-1" aria-hidden="true">
                <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ backgroundColor: 'var(--accent-primary)', animationDelay: '0ms' }} />
                <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ backgroundColor: 'var(--accent-primary)', animationDelay: '150ms' }} />
                <span className="w-1.5 h-1.5 rounded-full animate-bounce" style={{ backgroundColor: 'var(--accent-primary)', animationDelay: '300ms' }} />
              </span>
              <span>Akul AI is thinking...</span>
            </div>
          </div>
        )}

        {/* Friendly Error + Retry */}
        {error && (
          <div
            role="alert"
            className="rounded-xl border p-3 text-xs flex items-start justify-between gap-3"
            style={{
              backgroundColor: 'rgba(220, 38, 38, 0.08)',
              borderColor: '#DC2626',
              color: 'var(--text-primary)',
            }}
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
            {lastFailedRequest && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void onRetryLast()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold shrink-0 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--accent-primary)',
                }}
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Retry
              </button>
            )}
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] border-t shrink-0"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div
          className="flex items-end gap-2 rounded-xl border p-2"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            maxLength={4000}
            placeholder="Ask about Akul’s projects, skills, or paste a job description..."
            aria-label="Message Akul AI"
            className="flex-1 resize-none bg-transparent text-sm px-1.5 py-1.5 max-h-28 focus:outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
          <button
            type="submit"
            disabled={loading || !draft.trim()}
            aria-label="Send message"
            className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 cursor-pointer transition-opacity disabled:opacity-40"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-contrast)',
            }}
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-1.5 text-[10px] px-1 flex items-center justify-between" style={{ color: 'var(--text-muted)' }}>
          <span>Enter to send · Shift+Enter for new line</span>
          <span>Grounded in public portfolio data</span>
        </p>
      </form>
    </section>
  );
}
