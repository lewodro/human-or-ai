import { describe, expect, it } from "vitest";
import type { WorkersAIBinding } from "@hoa/bot-engine";
import { resolveProvider } from "../lib/engine";

const ai: WorkersAIBinding = {
  async run() {
    return { response: "hey" };
  },
};

describe("provider selection", () => {
  it("prefers DeepSeek when DEEPSEEK_API_KEY is set, even beside a Workers AI binding", () => {
    expect(resolveProvider({ DEEPSEEK_API_KEY: "sk-test" }, ai).name).toBe("deepseek");
    expect(resolveProvider({ DEEPSEEK_API_KEY: "sk-test", LLM_PROVIDER: "auto" }, ai).name).toBe("deepseek");
  });

  it("uses Workers AI when no DeepSeek key is configured", () => {
    expect(resolveProvider({}, ai).name).toMatch(/^workers-ai:/);
    expect(resolveProvider({ DEEPSEEK_API_KEY: "   " }, ai).name).toMatch(/^workers-ai:/);
  });

  it("honours an explicit provider and lets workers-ai force the AI binding", () => {
    expect(resolveProvider({ LLM_PROVIDER: "canned", DEEPSEEK_API_KEY: "sk-test" }, ai).name).toBe("canned");
    expect(resolveProvider({ LLM_PROVIDER: "workers-ai", DEEPSEEK_API_KEY: "sk-test" }, ai).name).toMatch(/^workers-ai:/);
    expect(resolveProvider({ LLM_PROVIDER: "openai", OPENAI_API_KEY: "sk-openai" }, ai).name).toBe("openai:gpt-4o-mini");
  });

  it("falls back cleanly when keys or bindings are missing", () => {
    expect(resolveProvider({}, undefined).name).toBe("canned");
    expect(resolveProvider({ LLM_PROVIDER: "deepseek" }, undefined).name).toBe("canned");
    expect(resolveProvider({ LLM_PROVIDER: "workers-ai" }, undefined).name).toBe("canned");
  });
});
