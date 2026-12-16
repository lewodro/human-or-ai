import { BotEngine, providerFromEnv } from "@hoa/bot-engine";

const globalEngine = globalThis as typeof globalThis & { __hoaEngine?: BotEngine };

export function getEngine(): BotEngine {
  if (!globalEngine.__hoaEngine) {
    globalEngine.__hoaEngine = new BotEngine({
      provider: providerFromEnv(),
      maxTokens: Number(process.env.LLM_MAX_TOKENS ?? 140),
      timeoutMs: Number(process.env.LLM_TIMEOUT_MS ?? 8000),
    });
  }
  return globalEngine.__hoaEngine;
}
