import { afterEach, describe, expect, it, vi } from "vitest";
import type { WorkersAIBinding } from "@hoa/bot-engine";
import { resolveProvider } from "../lib/engine";

const ai: WorkersAIBinding = {
  async run() {
    return { response: "hey" };
  },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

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
    // DeepSeek without a Workers AI binding still resolves to DeepSeek (no chain fallback).
    expect(resolveProvider({ DEEPSEEK_API_KEY: "k" }, undefined).name).toBe("deepseek");
  });

  it("falls back from DeepSeek to Workers AI when the DeepSeek call fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("rate limited", { status: 429 })));
    const provider = resolveProvider({ DEEPSEEK_API_KEY: "k" }, ai);
    expect(provider.name).toBe("deepseek"); // chain keeps the primary name
    const text = await provider.complete({ system: "s", messages: [{ role: "user", content: "hi" }] });
    expect(text).toBe("hey"); // served by Workers AI after DeepSeek threw
  });
});
