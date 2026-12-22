import { CannedProvider } from "./canned";
import { DeepSeekProvider } from "./deepseek";
import { OllamaProvider } from "./ollama";
import { OpenAICompatibleProvider } from "./openai";
import type { CompletionRequest, LlmProvider } from "./types";

export * from "./types";
export { CannedProvider } from "./canned";
export { DeepSeekProvider } from "./deepseek";
export { OllamaProvider } from "./ollama";
export { OpenAICompatibleProvider } from "./openai";
export { WorkersAIProvider, type WorkersAIBinding, type WorkersAIOptions } from "./workers-ai";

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
  OPENAI_API_KEY?: string;
  OPENAI_BASE_URL?: string;
  OPENAI_MODEL?: string;
  OPENROUTER_API_KEY?: string;
  OPENROUTER_MODEL?: string;
  GROQ_API_KEY?: string;
  GROQ_MODEL?: string;
  /** generic OpenAI-compatible settings */
  LLM_API_KEY?: string;
  LLM_BASE_URL?: string;
  LLM_MODEL?: string;
  OLLAMA_BASE_URL?: string;
  OLLAMA_MODEL?: string;
  LLM_TIMEOUT_MS?: string;
  LLM_MAX_TOKENS?: string;
  WORKERS_AI_MODEL?: string;
}

export function providerFromEnv(env: ProviderEnv = process.env as ProviderEnv): LlmProvider {
  const timeoutMs = Number(env.LLM_TIMEOUT_MS ?? 8000);
  const maxTokens = Number(env.LLM_MAX_TOKENS ?? 60);

  const explicit = env.LLM_PROVIDER?.trim().toLowerCase();
  const auto = env.DEEPSEEK_API_KEY
    ? "deepseek"
    : env.OPENAI_API_KEY
      ? "openai"
      : env.OPENROUTER_API_KEY
        ? "openrouter"
        : env.GROQ_API_KEY
          ? "groq"
          : env.LLM_API_KEY && env.LLM_BASE_URL && env.LLM_MODEL
            ? "openai-compatible"
            : "canned";
  const choice = explicit || auto;

  let primary: LlmProvider = new CannedProvider();

  if (choice === "deepseek" && env.DEEPSEEK_API_KEY) {
    primary = new DeepSeekProvider({
      apiKey: env.DEEPSEEK_API_KEY,
      baseUrl: env.DEEPSEEK_BASE_URL,
      model: env.DEEPSEEK_MODEL,
      timeoutMs,
      maxTokens,
    });
  } else if (choice === "openai" && env.OPENAI_API_KEY) {
    const model = env.OPENAI_MODEL ?? env.LLM_MODEL ?? "gpt-4o-mini";
    primary = new OpenAICompatibleProvider({
      name: `openai:${model}`,
      apiKey: env.OPENAI_API_KEY,
      baseUrl: env.OPENAI_BASE_URL ?? env.LLM_BASE_URL ?? "https://api.openai.com/v1",
      model,
      timeoutMs,
      maxTokens,
    });
  } else if (choice === "openrouter" && env.OPENROUTER_API_KEY) {
    const model = env.OPENROUTER_MODEL ?? env.LLM_MODEL ?? "openai/gpt-4o-mini";
    primary = new OpenAICompatibleProvider({
      name: `openrouter:${model}`,
      apiKey: env.OPENROUTER_API_KEY,
      baseUrl: env.LLM_BASE_URL ?? "https://openrouter.ai/api/v1",
      model,
      timeoutMs,
      maxTokens,
    });
  } else if (choice === "groq" && env.GROQ_API_KEY) {
    const model = env.GROQ_MODEL ?? env.LLM_MODEL ?? "llama-3.3-70b-versatile";
    primary = new OpenAICompatibleProvider({
      name: `groq:${model}`,
      apiKey: env.GROQ_API_KEY,
      baseUrl: env.LLM_BASE_URL ?? "https://api.groq.com/openai/v1",
      model,
      timeoutMs,
      maxTokens,
    });
  } else if (
    (choice === "openai-compatible" || choice === "openai_compatible" || choice === "custom" || choice === "together") &&
    env.LLM_BASE_URL &&
    env.LLM_MODEL
  ) {
    primary = new OpenAICompatibleProvider({
      name: `custom:${env.LLM_MODEL}`,
      apiKey: env.LLM_API_KEY,
      baseUrl: env.LLM_BASE_URL,
      model: env.LLM_MODEL,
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

  return new CachingProvider(primary);
}
