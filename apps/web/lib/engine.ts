import { BotEngine, CachingProvider, providerFromEnv, WorkersAIProvider, type WorkersAIBinding } from "@hoa/bot-engine";

interface EngineGlobal {
  __hoaEngine?: BotEngine;
  __hoaEnginePromise?: Promise<BotEngine>;
}

const globalEngine = globalThis as typeof globalThis & EngineGlobal;

/**
 * On Cloudflare Workers the `AI` binding is available through OpenNext's context.
 * Locally (or on any Node host) the import/context is unavailable and we fall back
 * to the provider selected from environment variables.
 */
async function workersAI(): Promise<WorkersAIBinding | undefined> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const env = getCloudflareContext().env as { AI?: WorkersAIBinding } | undefined;
    return env?.AI;
  } catch {
    return undefined;
  }
}

async function buildProvider() {
  const explicit = process.env.LLM_PROVIDER?.trim().toLowerCase();
  // An explicit external provider always wins (useful for local/paid deployments).
  if (explicit && explicit !== "workers-ai" && explicit !== "auto") return providerFromEnv();

  const ai = await workersAI();
  if (ai) {
    return new CachingProvider(
      new WorkersAIProvider(ai, {
        model: process.env.WORKERS_AI_MODEL ?? undefined,
        maxTokens: Number(process.env.LLM_MAX_TOKENS ?? 140),
        timeoutMs: Number(process.env.LLM_TIMEOUT_MS ?? 8000),
      }),
    );
  }
  return providerFromEnv();
}

export function getEngine(): Promise<BotEngine> {
  if (globalEngine.__hoaEngine) return Promise.resolve(globalEngine.__hoaEngine);
  if (!globalEngine.__hoaEnginePromise) {
    globalEngine.__hoaEnginePromise = (async () => {
      const engine = new BotEngine({
        provider: await buildProvider(),
        maxTokens: Number(process.env.LLM_MAX_TOKENS ?? 140),
        timeoutMs: Number(process.env.LLM_TIMEOUT_MS ?? 8000),
      });
      globalEngine.__hoaEngine = engine;
      return engine;
    })();
  }
  return globalEngine.__hoaEnginePromise;
}
