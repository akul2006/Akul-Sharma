export type VisitorMode = 'general' | 'recruiter' | 'academic';

export interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface RelatedLink {
  label: string;
  url: string;
  kind: 'page' | 'project' | 'android' | 'external';
}

export interface CareerFitAssessment {
  roleOverview: string;
  alignmentLabel: string;
  indicativeScoreNote: string;
  strongMatches: string[];
  partialMatches: string[];
  missingOrUnverified: string[];
  supportingProjects: string[];
  relevantAchievements: string[];
  suggestedInterviewQuestions: string[];
}

export interface AkulAiChatRequest {
  message: string;
  visitorMode?: VisitorMode;
  conversationHistory?: ChatHistoryTurn[];
}

export interface AkulAiChatResponse {
  ok: true;
  reply: string;
  visitorMode: VisitorMode;
  suggestedQuestions: string[];
  relatedLinks: RelatedLink[];
  careerFit?: CareerFitAssessment;
}

export interface AkulAiConfig {
  enabled: boolean;
  rateLimitPerMinute: number;
  globalRateLimitPerHour: number;
  maxConcurrentRequests: number;
  maxMessageLength: number;
  welcomeMessage: string;
  suggestedPrompts: Array<{ mode: VisitorMode; label: string; prompt: string }>;
}

export interface ProviderGenerateInput {
  systemInstruction: string;
  history: ChatHistoryTurn[];
  userMessage: string;
  maxOutputTokens: number;
  timeoutMs: number;
}

export class AiProviderError extends Error {
  readonly provider: 'gemini' | 'openai';
  readonly retryable: boolean;
  readonly timedOut: boolean;
  readonly statusCode?: number;

  constructor(
    provider: 'gemini' | 'openai',
    message: string,
    options: { retryable: boolean; timedOut?: boolean; statusCode?: number }
  ) {
    super(message);
    this.name = 'AiProviderError';
    this.provider = provider;
    this.retryable = options.retryable;
    this.timedOut = Boolean(options.timedOut);
    this.statusCode = options.statusCode;
  }
}

export interface AiProvider {
  readonly name: 'gemini' | 'openai';
  isConfigured(): boolean;
  generateStructuredReply(input: ProviderGenerateInput): Promise<string>;
}
