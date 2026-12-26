import {
  BotEngine,
  CachingProvider,
  providerFromEnv,
  withFallback,
  WorkersAIProvider,
  type LlmProvider,
  type ProviderEnv,
  type WorkersAIBinding,
} from "@hoa/bot-engine";

interface EngineGlobal {
  __hoaEngine?: BotEngine;
  __hoaEnginePromise?: Promise<BotEngine>;
  __hoaFreeEngine?: BotEngine;
  __hoaFreeEnginePromise?: Promise<BotEngine>;
}

const globalEngine = globalThis as typeof globalThis & EngineGlobal;

interface CloudflareEnv {
  AI?: WorkersAIBinding;
  LLM_PROVIDER?: string;
  DEEPSEEK_API_KEY?: string;
  DEEPSEEK_BASE_URL?: string;
  DEEPSEEK_MODEL?: string;
  LLM_MAX_TOKENS?: string;
  LLM_TIMEOUT_MS?: string;
  WORKERS_AI_MODEL?: string;
  AI_DAILY_TURN_LIMIT?: string;
  [key: string]: unknown;
}

const PROVIDER_KEYS: (keyof ProviderEnv | "WORKERS_AI_MODEL")[] = [
  "LLM_PROVIDER",
  "DEEPSEEK_API_KEY",
  "DEEPSEEK_BASE_URL",
  "DEEPSEEK_MODEL",
  "OPENAI_API_KEY",
  "OPENAI_BASE_URL",
  "OPENAI_MODEL",
  "OPENROUTER_API_KEY",
  "OPENROUTER_MODEL",
  "GROQ_API_KEY",
  "GROQ_MODEL",
  "LLM_API_KEY",
  "LLM_BASE_URL",
  "LLM_MODEL",
  "OLLAMA_BASE_URL",
  "OLLAMA_MODEL",
  "LLM_TIMEOUT_MS",
  "LLM_MAX_TOKENS",
  "WORKERS_AI_MODEL",
];

/**
 * On Cloudflare Workers the `AI` binding and Worker vars/secrets are available through
 * OpenNext's context. Locally (or on any Node host) that context doesn't exist and we use
 * process.env (e.g. apps/web/.env.local). Worker values are copied over process.env so a
 * `wrangler secret put DEEPSEEK_API_KEY` takes effect without rebuilding.
 */
async function cloudflareEnv(): Promise<CloudflareEnv | undefined> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    return getCloudflareContext().env as CloudflareEnv | undefined;
  } catch {
    return undefined;
  }
}

function mergedEnv(env: CloudflareEnv | undefined): ProviderEnv {
  const merged: Record<string, string | undefined> = { ...(process.env as Record<string, string | undefined>) };
  if (env) {
    for (const key of PROVIDER_KEYS) {
      const value = env[key];
      if (typeof value === "string" && value.trim()) merged[key] = value;
    }
  }
  return merged as ProviderEnv;
}

function workersAi(ai: WorkersAIBinding, env: ProviderEnv): CachingProvider {
  return new CachingProvider(
    new WorkersAIProvider(ai, {
      model: env.WORKERS_AI_MODEL ?? undefined,
      maxTokens: Number(env.LLM_MAX_TOKENS ?? 60),
      timeoutMs: Number(env.LLM_TIMEOUT_MS ?? 8000),
    }),
  );
}

/**
 * Pure provider selection (exported for tests):
 * 1. Explicit LLM_PROVIDER (canned / openai / openrouter / groq / ollama / custom / workers-ai).
 * 2. Auto: DEEPSEEK_API_KEY → DeepSeek chat API (preferred).
 * 3. Auto: Workers AI binding (`env.AI`) when no DeepSeek key is configured.
 * 4. Other env keys (OpenAI, OpenRouter, Groq, custom, Ollama), else canned fallback.
 */
export function resolveProvider(env: ProviderEnv, ai?: WorkersAIBinding): LlmProvider {
  const explicit = env.LLM_PROVIDER?.trim().toLowerCase();

  if (explicit === "workers-ai") {
    return ai ? workersAi(ai, env) : providerFromEnv(env);
  }
  if (explicit && explicit !== "auto") {
    return providerFromEnv(env);
  }
  if (env.DEEPSEEK_API_KEY?.trim()) {
    const deepseek = providerFromEnv({ ...env, LLM_PROVIDER: "deepseek" });
    // If DeepSeek fails (no balance, timeout, 5xx), fall back to the free Workers AI
    // binding instead of dropping to the scripted canned reply.
    if (ai) return withFallback(deepseek, workersAi(ai, env));
    return deepseek;
  }
  if (ai) {
    return workersAi(ai, env);
  }
  return providerFromEnv(env);
}

async function buildProvider(): Promise<{ provider: LlmProvider; env: ProviderEnv }> {
  const cf = await cloudflareEnv();
  const env = mergedEnv(cf);
  return { provider: resolveProvider(env, cf?.AI), env };
}

export function getEngine(): Promise<BotEngine> {
  if (globalEngine.__hoaEngine) return Promise.resolve(globalEngine.__hoaEngine);
  if (!globalEngine.__hoaEnginePromise) {
    globalEngine.__hoaEnginePromise = (async () => {
      const { provider, env } = await buildProvider();
      const engine = new BotEngine({
        provider,
        maxTokens: Number(env.LLM_MAX_TOKENS ?? 60),
        timeoutMs: Number(env.LLM_TIMEOUT_MS ?? 8000),
      });
      globalEngine.__hoaEngine = engine;
      return engine;
    })();
  }
  return globalEngine.__hoaEnginePromise;
}

/**
 * Free-only provider used once the daily paid-model budget is exhausted (or when the paid
 * provider is unavailable): Workers AI binding if present, otherwise the scripted canned
 * provider. Never calls DeepSeek, so it cannot add spend.
 */
export function resolveFreeProvider(env: ProviderEnv, ai?: WorkersAIBinding): LlmProvider {
  if (ai) return workersAi(ai, env);
  return providerFromEnv({ ...env, LLM_PROVIDER: "canned" });
}

async function buildFreeProvider(): Promise<{ provider: LlmProvider; env: ProviderEnv }> {
  const cf = await cloudflareEnv();
  const env = mergedEnv(cf);
  return { provider: resolveFreeProvider(env, cf?.AI), env };
}

export function getFreeEngine(): Promise<BotEngine> {
  if (globalEngine.__hoaFreeEngine) return Promise.resolve(globalEngine.__hoaFreeEngine);
  if (!globalEngine.__hoaFreeEnginePromise) {
    globalEngine.__hoaFreeEnginePromise = (async () => {
      const { provider, env } = await buildFreeProvider();
      const engine = new BotEngine({
        provider,
        maxTokens: Number(env.LLM_MAX_TOKENS ?? 60),
        timeoutMs: Number(env.LLM_TIMEOUT_MS ?? 8000),
      });
      globalEngine.__hoaFreeEngine = engine;
      return engine;
    })();
  }
  return globalEngine.__hoaFreeEnginePromise;
}

/** Daily global cap on paid AI calls (default 2500/day). */
export async function getAiDailyTurnLimit(): Promise<number> {
  const cf = await cloudflareEnv();
  const raw = cf?.AI_DAILY_TURN_LIMIT ?? process.env.AI_DAILY_TURN_LIMIT;
  const n = Number(raw ?? 2500);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 2500;
}
