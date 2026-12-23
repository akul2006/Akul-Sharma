import React, { Suspense, lazy, useCallback, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { apiUrl } from '../../utils/apiUrl.ts';
import type {
  AkulAiMessage,
  CareerFitAssessment,
  RelatedLink,
  VisitorMode,
} from './akulAiTypes.ts';

const AkulAiPanel = lazy(() => import('./AkulAiPanel.tsx'));

interface ApiChatResponse {
  ok?: boolean;
  reply?: string;
  visitorMode?: VisitorMode;
  suggestedQuestions?: string[];
  relatedLinks?: RelatedLink[];
  careerFit?: CareerFitAssessment;
  error?: string;
}

export function AkulAiWidget() {
  const [open, setOpen] = useState(false);
  const [visitorMode, setVisitorMode] = useState<VisitorMode>('general');
  const [messages, setMessages] = useState<AkulAiMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedRequest, setLastFailedRequest] = useState<{
    text: string;
    mode: VisitorMode;
  } | null>(null);

  const executeChatRequest = useCallback(
    async (
      text: string,
      mode: VisitorMode,
      historySource: AkulAiMessage[]
    ) => {
      const historyPayload = historySource.slice(-12).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      setError(null);
      setLastFailedRequest(null);
      setLoading(true);

      try {
        const res = await fetch(apiUrl('/api/akul-ai/chat'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            visitorMode: mode,
            conversationHistory: historyPayload,
          }),
        });

        const data = (await res.json().catch(() => ({}))) as ApiChatResponse;
        if (!res.ok || !data.reply) {
          throw new Error(
            data.error || 'Akul AI could not respond right now. Please try again.'
          );
        }

        const assistantMsg: AkulAiMessage = {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role: 'assistant',
          content: data.reply,
          visitorMode: data.visitorMode ?? mode,
          suggestedQuestions: data.suggestedQuestions ?? [],
          relatedLinks: data.relatedLinks ?? [],
          careerFit: data.careerFit,
        };

        setMessages((prev) => [...prev, assistantMsg]);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to reach Akul AI right now. Please try again.'
        );
        setLastFailedRequest({ text, mode });
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const sendMessage = useCallback(
    async (rawText: string, modeOverride?: VisitorMode) => {
      const text = rawText.trim();
      if (!text || loading) return;

      const activeMode = modeOverride ?? visitorMode;
      const userMsg: AkulAiMessage = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: 'user',
        content: text,
        visitorMode: activeMode,
      };

      const historyBeforeTurn = messages;
      setMessages((prev) => [...prev, userMsg]);
      await executeChatRequest(text, activeMode, historyBeforeTurn);
    },
    [executeChatRequest, loading, messages, visitorMode]
  );

  const retryLast = useCallback(async () => {
    if (!lastFailedRequest || loading) return;
    await executeChatRequest(
      lastFailedRequest.text,
      lastFailedRequest.mode,
      messages.slice(0, -1)
    );
  }, [executeChatRequest, lastFailedRequest, loading, messages]);

  const clearConversation = useCallback(() => {
    setMessages([]);
    setError(null);
    setLastFailedRequest(null);
  }, []);

  return (
    <>
      {open && (
        <Suspense
          fallback={
            <div
              role="status"
              className="fixed bottom-24 right-7 z-50 rounded-xl border px-4 py-3 text-xs shadow-lg"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              Opening Akul AI...
            </div>
          }
        >
          <AkulAiPanel
            messages={messages}
            visitorMode={visitorMode}
            loading={loading}
            error={error}
            lastFailedRequest={lastFailedRequest}
            onChangeMode={setVisitorMode}
            onSendMessage={sendMessage}
            onRetryLast={retryLast}
            onClearConversation={clearConversation}
            onClose={() => setOpen(false)}
          />
        </Suspense>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={open ? 'Minimize Akul AI assistant' : 'Open Akul AI assistant'}
        className="fixed bottom-5 right-5 sm:bottom-7 sm:right-7 z-40 h-12 px-4 rounded-full shadow-lg border flex items-center gap-2 text-sm font-semibold transition-transform duration-200 hover:scale-[1.03] active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
        style={{
          backgroundColor: 'var(--accent-primary)',
          color: 'var(--accent-contrast)',
          borderColor: 'color-mix(in srgb, var(--accent-contrast) 22%, transparent)',
          outlineColor: 'var(--accent-primary)',
        }}
      >
        <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Akul AI</span>
      </button>
    </>
  );
}
