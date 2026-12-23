import { GoogleGenAI } from '@google/genai';
import { AiProviderError, type AiProvider, type ProviderGenerateInput } from '../types.ts';

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

function extractHttpStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const candidate = err as { status?: unknown; statusCode?: unknown; code?: unknown };
  if (typeof candidate.status === 'number') return candidate.status;
  if (typeof candidate.statusCode === 'number') return candidate.statusCode;
  if (typeof candidate.code === 'number') return candidate.code;
  return undefined;
}

export class GeminiProvider implements AiProvider {
  readonly name = 'gemini' as const;
  private client: GoogleGenAI | null = null;
  private cachedKey = '';

  private getApiKey(): string {
    return process.env.GEMINI_API_KEY?.trim() || '';
  }

  private getModel(): string {
    return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  }

  isConfigured(): boolean {
    const key = this.getApiKey();
    return Boolean(key && key !== 'MY_GEMINI_API_KEY');
  }

  private getClient(): GoogleGenAI {
    const key = this.getApiKey();
    if (!this.client || this.cachedKey !== key) {
      this.client = new GoogleGenAI({ apiKey: key });
      this.cachedKey = key;
    }
    return this.client;
  }

  async generateStructuredReply(input: ProviderGenerateInput): Promise<string> {
    if (!this.isConfigured()) {
      throw new AiProviderError('gemini', 'Gemini provider is not configured.', {
        retryable: true,
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), input.timeoutMs);

    try {
      const contents = [
        ...input.history.map((turn) => ({
          role: turn.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: turn.content }],
        })),
        {
          role: 'user',
          parts: [{ text: input.userMessage }],
        },
      ];

      const response = await this.getClient().models.generateContent({
        model: this.getModel(),
        contents,
        config: {
          systemInstruction: input.systemInstruction,
          maxOutputTokens: input.maxOutputTokens,
          temperature: 0.45,
          responseMimeType: 'application/json',
          abortSignal: controller.signal,
        },
      });

      const text = typeof response.text === 'string' ? response.text.trim() : '';
      if (!text) {
        throw new AiProviderError('gemini', 'Gemini returned an empty response.', {
          retryable: true,
        });
      }
      return text;
    } catch (err) {
      if (err instanceof AiProviderError) {
        throw err;
      }

      const timedOut =
        controller.signal.aborted ||
        (err instanceof Error &&
          (err.name === 'AbortError' || err.message.toLowerCase().includes('aborted')));
      if (timedOut) {
        throw new AiProviderError('gemini', 'Gemini request timed out.', {
          retryable: false,
          timedOut: true,
          statusCode: 504,
        });
      }

      const status = extractHttpStatus(err);
      const retryable = status === undefined || status === 429 || status >= 500;
      const msg = err instanceof Error ? err.message : 'Gemini request failed.';
      throw new AiProviderError('gemini', msg, {
        retryable,
        statusCode: status,
      });
    } finally {
      clearTimeout(timer);
    }
  }
}
