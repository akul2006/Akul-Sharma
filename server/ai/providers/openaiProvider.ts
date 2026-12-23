import OpenAI from 'openai';
import { AiProviderError, type AiProvider, type ProviderGenerateInput } from '../types.ts';

const DEFAULT_OPENAI_MODEL = 'gpt-4o-mini';

function extractStatusCode(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const candidate = err as { status?: unknown; statusCode?: unknown };
  if (typeof candidate.status === 'number') return candidate.status;
  if (typeof candidate.statusCode === 'number') return candidate.statusCode;
  return undefined;
}

export class OpenAiProvider implements AiProvider {
  readonly name = 'openai' as const;
  private client: OpenAI | null = null;
  private cachedKey = '';

  private getApiKey(): string {
    return process.env.OPENAI_API_KEY?.trim() || '';
  }

  private getModel(): string {
    return process.env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL;
  }

  isConfigured(): boolean {
    const key = this.getApiKey();
    return Boolean(key && key !== 'MY_OPENAI_API_KEY');
  }

  private getClient(): OpenAI {
    const key = this.getApiKey();
    if (!this.client || this.cachedKey !== key) {
      this.client = new OpenAI({ apiKey: key });
      this.cachedKey = key;
    }
    return this.client;
  }

  async generateStructuredReply(input: ProviderGenerateInput): Promise<string> {
    if (!this.isConfigured()) {
      throw new AiProviderError('openai', 'OpenAI provider is not configured.', {
        retryable: false,
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), input.timeoutMs);

    try {
      const completion = await this.getClient().chat.completions.create(
        {
          model: this.getModel(),
          temperature: 0.45,
          max_tokens: input.maxOutputTokens,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: input.systemInstruction },
            ...input.history.map((turn) => ({
              role: turn.role,
              content: turn.content,
            })),
            { role: 'user', content: input.userMessage },
          ],
        },
        {
          signal: controller.signal,
          timeout: input.timeoutMs,
        }
      );

      const text = completion.choices[0]?.message?.content?.trim() ?? '';
      if (!text) {
        throw new AiProviderError('openai', 'OpenAI returned an empty response.', {
          retryable: false,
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
          (err.name === 'AbortError' ||
            err.name === 'APIConnectionTimeoutError' ||
            err.message.toLowerCase().includes('timed out')));
      if (timedOut) {
        throw new AiProviderError('openai', 'OpenAI request timed out.', {
          retryable: false,
          timedOut: true,
          statusCode: 504,
        });
      }

      const status = extractStatusCode(err);
      const msg = err instanceof Error ? err.message : 'OpenAI request failed.';
      throw new AiProviderError('openai', msg, {
        retryable: false,
        statusCode: status,
      });
    } finally {
      clearTimeout(timer);
    }
  }
}
