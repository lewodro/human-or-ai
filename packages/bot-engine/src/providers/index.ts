import { CannedProvider } from "./canned";
import { DeepSeekProvider } from "./deepseek";
import { OllamaProvider } from "./ollama";
import type { CompletionRequest, LlmProvider } from "./types";

export * from "./types";
export { CannedProvider } from "./canned";
export { DeepSeekProvider } from "./deepseek";
export { OllamaProvider } from "./ollama";

export function withFallback(primary: LlmProvider, fallback: LlmProvider = new CannedProvider()): LlmProvider {
  return {
    name: primary.name,
    async complete(request: CompletionRequest): Promise<string> {
      try {
        return await primary.complete(request);
      } catch {
        return fallback.complete(request);
      }
    },
  };
}

export class CachingProvider implements LlmProvider {
  private cache = new Map<string, { value: string; at: number }>();

  constructor(
    private inner: LlmProvider,
    private ttlMs = 5 * 60_000,
    private maxEntries = 500,
  ) {}

  get name(): string {
    return this.inner.name;
  }

  async complete(request: CompletionRequest): Promise<string> {
    const key = JSON.stringify(request);
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < this.ttlMs) return hit.value;
    const value = await this.inner.complete(request);
    if (this.cache.size >= this.maxEntries) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(key, { value, at: Date.now() });
    return value;
  }
}

export interface ProviderEnv {
  LLM_PROVIDER?: string;
  DEEPSEEK_API_KEY?: string;
  DEEPSEEK_BASE_URL?: string;
  DEEPSEEK_MODEL?: string;
  OLLAMA_BASE_URL?: string;
  OLLAMA_MODEL?: string;
  LLM_TIMEOUT_MS?: string;
  LLM_MAX_TOKENS?: string;
}

export function providerFromEnv(env: ProviderEnv = process.env as ProviderEnv): LlmProvider {
  const fallback = new CannedProvider();
  const timeoutMs = Number(env.LLM_TIMEOUT_MS ?? 8000);
  const maxTokens = Number(env.LLM_MAX_TOKENS ?? 140);
  const choice = env.LLM_PROVIDER ?? (env.DEEPSEEK_API_KEY ? "deepseek" : "canned");

  let primary: LlmProvider = fallback;
  if (choice === "deepseek" && env.DEEPSEEK_API_KEY) {
    primary = new DeepSeekProvider({
      apiKey: env.DEEPSEEK_API_KEY,
      baseUrl: env.DEEPSEEK_BASE_URL,
      model: env.DEEPSEEK_MODEL,
      timeoutMs,
      maxTokens,
    });
  } else if (choice === "ollama") {
    primary = new OllamaProvider({
      baseUrl: env.OLLAMA_BASE_URL,
      model: env.OLLAMA_MODEL,
      timeoutMs,
      maxTokens,
    });
  }

  return new CachingProvider(withFallback(primary, fallback));
}
