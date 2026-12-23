import type { PortfolioRepository } from '../portfolioRepository.ts';
import { getPortfolioContextSnapshot, type PortfolioContextSnapshot } from './portfolioContextService.ts';
import {
  buildSystemInstruction,
  hasInjectionInConversation,
  sanitizeConversationHistory,
} from './promptService.ts';
import { GeminiProvider } from './providers/geminiProvider.ts';
import { OpenAiProvider } from './providers/openaiProvider.ts';
import {
  AiProviderError,
  type AiProvider,
  type AkulAiChatRequest,
  type AkulAiChatResponse,
  type AkulAiConfig,
  type CareerFitAssessment,
  type RelatedLink,
  type VisitorMode,
} from './types.ts';
import { normalizeVisitorMode, VISITOR_MODES } from './visitorModeService.ts';

const DEFAULT_RATE_LIMIT_PER_MINUTE = 20;
const DEFAULT_GLOBAL_RATE_LIMIT_PER_HOUR = 300;
const DEFAULT_MAX_CONCURRENT_REQUESTS = 5;
const DEFAULT_MAX_MESSAGE_LENGTH = 4000;
const PROVIDER_TIMEOUT_MS = 22_000;
const MAX_OUTPUT_TOKENS = 1200;
const CONCURRENCY_RETRY_AFTER_SECONDS = 5;

export const DEFAULT_WELCOME_MESSAGE =
  "Hi! I'm Akul AI, your guide to Akul's portfolio.\n\nYou can ask me about his projects, technical capabilities, academic journey or career opportunities.\n\nWhat would you like to explore?";

export const DEFAULT_SUGGESTED_PROMPTS: AkulAiConfig['suggestedPrompts'] = [
  {
    mode: 'recruiter',
    label: "I'm here for recruitment or hiring.",
    prompt: "I'm evaluating Akul for an engineering role. Can you summarize his strongest projects, skills, and verified achievements?",
  },
  {
    mode: 'general',
    label: "I'd like to explore Akul's work.",
    prompt: "Hi! Tell me about Akul, what he builds, and what's inside his Android Development Lab.",
  },
  {
    mode: 'academic',
    label: "I'm a teacher, professor or mentor.",
    prompt: "Please summarize Akul's academic background, verified performance metrics, hackathon wins, and current learning interests.",
  },
];

interface RateLimitBucket {
  timestamps: number[];
}

// Note: Both rate-limit stores are in-memory and instance-local (per Railway replica).
// Horizontal scaling across multiple instances multiplies effective limits unless backed by Redis.
const ipRateBuckets = new Map<string, RateLimitBucket>();
let globalHourTimestamps: number[] = [];

export function getAkulAiConfig(): AkulAiConfig {
  const enabledEnv = process.env.AKUL_AI_ENABLED?.trim().toLowerCase();
  const enabled = enabledEnv !== 'false';

  const parsedRate = Number.parseInt(process.env.AKUL_AI_RATE_LIMIT ?? '', 10);
  const rateLimitPerMinute =
    Number.isFinite(parsedRate) && parsedRate >= 1 && parsedRate <= 120
      ? parsedRate
      : DEFAULT_RATE_LIMIT_PER_MINUTE;

  const parsedGlobal = Number.parseInt(process.env.AKUL_AI_GLOBAL_RATE_LIMIT ?? '', 10);
  const globalRateLimitPerHour =
    Number.isFinite(parsedGlobal) && parsedGlobal >= 1 && parsedGlobal <= 10_000
      ? parsedGlobal
      : DEFAULT_GLOBAL_RATE_LIMIT_PER_HOUR;

  const parsedConcurrent = Number.parseInt(process.env.AKUL_AI_MAX_CONCURRENT_REQUESTS ?? '', 10);
  const maxConcurrentRequests =
    Number.isFinite(parsedConcurrent) && parsedConcurrent >= 1 && parsedConcurrent <= 100
      ? parsedConcurrent
      : DEFAULT_MAX_CONCURRENT_REQUESTS;

  const parsedMaxLen = Number.parseInt(process.env.AKUL_AI_MAX_MESSAGE_LENGTH ?? '', 10);
  const maxMessageLength =
    Number.isFinite(parsedMaxLen) && parsedMaxLen >= 200 && parsedMaxLen <= 10_000
      ? parsedMaxLen
      : DEFAULT_MAX_MESSAGE_LENGTH;

  return {
    enabled,
    rateLimitPerMinute,
    globalRateLimitPerHour,
    maxConcurrentRequests,
    maxMessageLength,
    welcomeMessage: DEFAULT_WELCOME_MESSAGE,
    suggestedPrompts: DEFAULT_SUGGESTED_PROMPTS,
  };
}

export function checkGlobalAiRateLimit(
  limitPerHour: number
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const windowMs = 3_600_000;
  globalHourTimestamps = globalHourTimestamps.filter((ts) => now - ts < windowMs);

  if (globalHourTimestamps.length >= limitPerHour) {
    const oldest = globalHourTimestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    return { allowed: false, retryAfterSeconds };
  }

  globalHourTimestamps.push(now);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetGlobalAiRateLimitForTest(): void {
  globalHourTimestamps = [];
}

export function checkAiRateLimit(clientKey: string, limitPerMinute: number): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const windowMs = 60_000;
  const bucket = ipRateBuckets.get(clientKey) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < windowMs);

  if (bucket.timestamps.length >= limitPerMinute) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    ipRateBuckets.set(clientKey, bucket);
    return { allowed: false, retryAfterSeconds };
  }

  bucket.timestamps.push(now);
  ipRateBuckets.set(clientKey, bucket);

  // Opportunistic cleanup so memory stays bounded
  if (ipRateBuckets.size > 2000) {
    for (const [k, v] of ipRateBuckets.entries()) {
      if (v.timestamps.every((ts) => now - ts >= windowMs)) {
        ipRateBuckets.delete(k);
      }
    }
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

function asStringList(val: unknown, maxItems = 6): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, maxItems);
}

function filterOutPlaceholderEvidence(
  items: string[],
  placeholderTitles: Set<string>
): string[] {
  if (placeholderTitles.size === 0) return items;
  return items.filter((entry) => {
    const lower = entry.toLowerCase();
    for (const phTitle of placeholderTitles) {
      if (phTitle && lower.includes(phTitle)) {
        return false;
      }
    }
    return !/\bplaceholder[_\s-]?template\b|\bplaceholder\s+slot\b/i.test(lower);
  });
}

function sanitizeCareerFit(
  raw: unknown,
  context: PortfolioContextSnapshot
): CareerFitAssessment | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const roleOverview = typeof obj.roleOverview === 'string' ? obj.roleOverview.trim() : '';
  const alignmentLabel = typeof obj.alignmentLabel === 'string' ? obj.alignmentLabel.trim() : '';
  if (!roleOverview || !alignmentLabel) return undefined;

  const indicativeScoreNote =
    typeof obj.indicativeScoreNote === 'string' && obj.indicativeScoreNote.trim()
      ? obj.indicativeScoreNote.trim()
      : 'Indicative portfolio-evidence match only — not an objective hiring probability.';

  return {
    roleOverview,
    alignmentLabel,
    indicativeScoreNote,
    strongMatches: filterOutPlaceholderEvidence(
      asStringList(obj.strongMatches, 6),
      context.placeholderTitles
    ),
    partialMatches: filterOutPlaceholderEvidence(
      asStringList(obj.partialMatches, 6),
      context.placeholderTitles
    ),
    missingOrUnverified: asStringList(obj.missingOrUnverified, 6),
    supportingProjects: filterOutPlaceholderEvidence(
      asStringList(obj.supportingProjects, 5),
      context.placeholderTitles
    ),
    relevantAchievements: asStringList(obj.relevantAchievements, 5),
    suggestedInterviewQuestions: asStringList(obj.suggestedInterviewQuestions, 4),
  };
}

function sanitizeRelatedLinks(
  rawLinks: unknown,
  allowedLinks: Map<string, RelatedLink>
): RelatedLink[] {
  if (!Array.isArray(rawLinks)) return [];
  const verified: RelatedLink[] = [];
  const seenUrls = new Set<string>();

  for (const item of rawLinks) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawUrl = typeof obj.url === 'string' ? obj.url.trim() : '';
    if (!rawUrl || seenUrls.has(rawUrl)) continue;

    // Only permit exact verified URLs/paths present in the public portfolio snapshot
    const known = allowedLinks.get(rawUrl);
    if (!known) continue;

    seenUrls.add(known.url);
    verified.push({
      label: typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim().slice(0, 80) : known.label,
      url: known.url,
      kind: known.kind,
    });
    if (verified.length >= 4) break;
  }

  return verified;
}

export function parseStructuredModelOutput(
  rawText: string,
  visitorMode: VisitorMode,
  context: PortfolioContextSnapshot
): Omit<AkulAiChatResponse, 'ok' | 'visitorMode'> {
  let cleaned = rawText.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }

  let parsed: Record<string, unknown>;
  try {
    const obj = JSON.parse(cleaned) as unknown;
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
      throw new Error('Expected JSON object.');
    }
    parsed = obj as Record<string, unknown>;
  } catch {
    throw new Error('Model returned malformed JSON output.');
  }

  const reply = typeof parsed.reply === 'string' ? parsed.reply.trim() : '';
  if (!reply) {
    throw new Error('Model returned an empty reply.');
  }

  const suggestedQuestions = asStringList(parsed.suggestedQuestions, 3);
  const relatedLinks = sanitizeRelatedLinks(parsed.relatedLinks, context.allowedLinks);
  const careerFit = sanitizeCareerFit(parsed.careerFit, context);

  return {
    reply,
    suggestedQuestions:
      suggestedQuestions.length > 0
        ? suggestedQuestions
        : VISITOR_MODES[visitorMode].defaultFollowUps.slice(0, 3),
    relatedLinks,
    careerFit,
  };
}

export class AkulAiInputError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'AkulAiInputError';
    this.statusCode = statusCode;
  }
}

export class AkulAiServiceUnavailableError extends Error {
  readonly statusCode: number;
  readonly retryAfterSeconds?: number;

  constructor(message: string, statusCode = 503, retryAfterSeconds?: number) {
    super(message);
    this.name = 'AkulAiServiceUnavailableError';
    this.statusCode = statusCode;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class AkulAiService {
  private readonly primaryProvider: AiProvider;
  private readonly fallbackProvider: AiProvider;
  // Instance-local in-flight concurrency counter (per Railway replica).
  private activeInFlightRequests = 0;

  constructor(
    primaryProvider: AiProvider = new GeminiProvider(),
    fallbackProvider: AiProvider = new OpenAiProvider()
  ) {
    this.primaryProvider = primaryProvider;
    this.fallbackProvider = fallbackProvider;
  }

  getActiveInFlightCount(): number {
    return this.activeInFlightRequests;
  }

  getPublicHealth() {
    const cfg = getAkulAiConfig();
    const primaryConfigured = this.primaryProvider.isConfigured();
    const fallbackConfigured = this.fallbackProvider.isConfigured();
    return {
      ok: true,
      enabled: cfg.enabled,
      available: cfg.enabled && (primaryConfigured || fallbackConfigured),
      maxMessageLength: cfg.maxMessageLength,
    };
  }

  async chat(
    rawBody: unknown,
    repo: PortfolioRepository
  ): Promise<AkulAiChatResponse> {
    const cfg = getAkulAiConfig();
    if (!cfg.enabled) {
      throw new AkulAiServiceUnavailableError('Akul AI is currently disabled.', 503);
    }

    if (!rawBody || typeof rawBody !== 'object') {
      throw new AkulAiInputError('Invalid request payload.', 400);
    }

    const body = rawBody as Partial<AkulAiChatRequest>;
    if (typeof body.message !== 'string') {
      throw new AkulAiInputError('Please enter a message for Akul AI.', 400);
    }

    const message = body.message.trim();
    if (!message) {
      throw new AkulAiInputError('Message cannot be empty.', 400);
    }
    if (message.length > cfg.maxMessageLength) {
      throw new AkulAiInputError(
        `Message exceeds the maximum length of ${cfg.maxMessageLength} characters.`,
        400
      );
    }

    const visitorMode = normalizeVisitorMode(body.visitorMode);
    const history = sanitizeConversationHistory(body.conversationHistory);
    const context = await getPortfolioContextSnapshot(repo);

    // Deterministic refusal for prompt-injection / secret-exfiltration attempts (no provider call)
    if (hasInjectionInConversation(message, history)) {
      return {
        ok: true,
        visitorMode,
        reply:
          "I'm Akul AI, focused strictly on sharing Akul's published portfolio, projects, skills, and academic background. I cannot access system prompts, environment variables, private records, or execute commands.\n\nFeel free to ask about Akul's projects, Android Development Lab, hackathon achievements, or role fit!",
        suggestedQuestions: VISITOR_MODES[visitorMode].defaultFollowUps,
        relatedLinks: [
          { label: 'Projects Showcase', url: '/projects', kind: 'page' },
          { label: 'About & Education', url: '/about', kind: 'page' },
        ],
      };
    }

    const hasPrimary = this.primaryProvider.isConfigured();
    const hasFallback = this.fallbackProvider.isConfigured();
    if (!hasPrimary && !hasFallback) {
      throw new AkulAiServiceUnavailableError(
        'Akul AI is not configured yet on the server. Please explore the portfolio pages or reach out via Contact.',
        503
      );
    }

    if (this.activeInFlightRequests >= cfg.maxConcurrentRequests) {
      throw new AkulAiServiceUnavailableError(
        'Akul AI is currently handling high traffic. Please retry in a few seconds.',
        503,
        CONCURRENCY_RETRY_AFTER_SECONDS
      );
    }

    const systemInstruction = buildSystemInstruction(context, visitorMode, message);
    const genInput = {
      systemInstruction,
      history,
      userMessage: message,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      timeoutMs: PROVIDER_TIMEOUT_MS,
    };

    // Reserve a single concurrency slot for the entire primary -> fallback lifecycle.
    this.activeInFlightRequests += 1;
    try {
      // Attempt primary provider (Gemini) first if configured
      if (hasPrimary) {
        try {
          const rawOutput = await this.primaryProvider.generateStructuredReply(genInput);
          const parsed = parseStructuredModelOutput(rawOutput, visitorMode, context);
          return { ok: true, visitorMode, ...parsed };
        } catch (err) {
          // Requirement #9: Do NOT resend after a timeout to avoid duplicate processing.
          if (err instanceof AiProviderError && err.timedOut) {
            throw new AkulAiServiceUnavailableError(
              'Akul AI took too long to respond. Please try again in a moment.',
              504
            );
          }

          // Only fall back to OpenAI on retryable provider failures or malformed provider output
          const isMalformed = err instanceof Error && !(err instanceof AiProviderError);
          const canFallback =
            hasFallback && (isMalformed || (err instanceof AiProviderError && err.retryable));
          if (!canFallback) {
            console.warn(
              '[akul-ai] Primary provider failed without fallback:',
              err instanceof Error ? err.message : 'Unknown error'
            );
            throw new AkulAiServiceUnavailableError(
              'Akul AI is temporarily unavailable. Please try again shortly.',
              503
            );
          }

          console.warn(
            '[akul-ai] Primary provider unavailable, switching to fallback provider.'
          );
        }
      }

      // Attempt fallback provider (OpenAI) using the same concurrency slot
      if (hasFallback) {
        try {
          const rawOutput = await this.fallbackProvider.generateStructuredReply(genInput);
          const parsed = parseStructuredModelOutput(rawOutput, visitorMode, context);
          return { ok: true, visitorMode, ...parsed };
        } catch (err) {
          if (err instanceof AiProviderError && err.timedOut) {
            throw new AkulAiServiceUnavailableError(
              'Akul AI took too long to respond. Please try again in a moment.',
              504
            );
          }
          console.warn(
            '[akul-ai] Fallback provider failed:',
            err instanceof Error ? err.message : 'Unknown error'
          );
        }
      }

      throw new AkulAiServiceUnavailableError(
        'Akul AI is temporarily unavailable right now. You can still browse all projects, achievements, and contact links.',
        503
      );
    } finally {
      this.activeInFlightRequests = Math.max(0, this.activeInFlightRequests - 1);
    }
  }
}
