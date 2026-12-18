import { afterEach, describe, expect, it, vi } from "vitest";
import { OpenAICompatibleProvider } from "../src/providers/openai";
import { providerFromEnv } from "../src/providers/index";
import { buildSystemPrompt } from "../src/prompt";
import { createPersona } from "../src/persona";
import { compensateLatency } from "../src/engine";
import type { LatencyPlan } from "@hoa/shared";

afterEach(() => {
  vi.unstubAllGlobals();
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("OpenAICompatibleProvider", () => {
  it("posts system + chat turns to /chat/completions and returns trimmed text", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ choices: [{ message: { content: "  florida lol  " } }] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const provider = new OpenAICompatibleProvider({
      name: "test",
      apiKey: "sk-test",
      baseUrl: "https://api.example.com/v1/",
      model: "some-model",
    });
    const text = await provider.complete({
      system: "You are Tess.",
      messages: [
        { role: "user", content: "hi where u from" },
        { role: "assistant", content: "hey" },
        { role: "user", content: "where u from" },
      ],
      maxTokens: 60,
      temperature: 0.9,
    });

    expect(text).toBe("florida lol");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.example.com/v1/chat/completions");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer sk-test");
    const body = JSON.parse(String(init.body)) as {
      model: string;
      messages: { role: string; content: string }[];
      max_tokens: number;
      temperature: number;
      stream: boolean;
    };
    expect(body.model).toBe("some-model");
    expect(body.messages[0]).toEqual({ role: "system", content: "You are Tess." });
    expect(body.messages).toHaveLength(4);
    expect(body.messages[3]).toEqual({ role: "user", content: "where u from" });
    expect(body.max_tokens).toBe(60);
    expect(body.temperature).toBe(0.9);
    expect(body.stream).toBe(false);
  });

  it("throws with status and body snippet on an HTTP error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("rate limited", { status: 429 })));
    const provider = new OpenAICompatibleProvider({
      apiKey: "k",
      baseUrl: "https://api.example.com/v1",
      model: "m",
    });
    await expect(
      provider.complete({ system: "s", messages: [{ role: "user", content: "hi" }] }),
    ).rejects.toThrow(/429/);
  });

  it("rejects an empty completion", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ choices: [{ message: { content: "   " } }] })));
    const provider = new OpenAICompatibleProvider({ apiKey: "k", baseUrl: "https://x/v1", model: "m" });
    await expect(
      provider.complete({ system: "s", messages: [{ role: "user", content: "hi" }] }),
    ).rejects.toThrow(/empty/);
  });
});

describe("providerFromEnv", () => {
  it("picks canned when nothing is configured", () => {
    expect(providerFromEnv({}).name).toBe("canned");
  });

  it("auto-detects the common provider keys", () => {
    expect(providerFromEnv({ DEEPSEEK_API_KEY: "k" }).name).toBe("deepseek");
    expect(providerFromEnv({ OPENAI_API_KEY: "k" }).name).toBe("openai:gpt-4o-mini");
    expect(providerFromEnv({ OPENROUTER_API_KEY: "k" }).name).toMatch(/^openrouter:/);
    expect(providerFromEnv({ GROQ_API_KEY: "k" }).name).toMatch(/^groq:/);
  });

  it("supports explicit provider selection, custom endpoints and ollama", () => {
    expect(providerFromEnv({ LLM_PROVIDER: "ollama", OLLAMA_MODEL: "qwen2.5:3b" }).name).toBe("ollama");
    expect(
      providerFromEnv({
        LLM_PROVIDER: "openai-compatible",
        LLM_BASE_URL: "http://localhost:1234/v1",
        LLM_MODEL: "local-model",
        LLM_API_KEY: "x",
      }).name,
    ).toBe("custom:local-model");
    expect(
      providerFromEnv({ LLM_PROVIDER: "openai", OPENAI_API_KEY: "k", OPENAI_MODEL: "gpt-4.1-mini" }).name,
    ).toBe("openai:gpt-4.1-mini");
    // Explicitly asking for canned always wins.
    expect(providerFromEnv({ LLM_PROVIDER: "canned", DEEPSEEK_API_KEY: "k" }).name).toBe("canned");
  });
});

describe("prompt and latency", () => {
  it("tells the model where the persona is from and to answer location questions casually", () => {
    const persona = createPersona({ seed: 12345, difficulty: "medium" });
    const prompt = buildSystemPrompt({ persona, memorySummary: "The chat just started." });
    expect(prompt).toContain(persona.region);
    expect(prompt).toContain(persona.city);
    expect(prompt).toContain("60-second");
    expect(prompt.toLowerCase()).toContain("where you're from");
    expect(prompt).not.toMatch(/as an assistant|helpful assistant/);
    expect(prompt).toContain("The chat just started.");
  });

  it("compensates model latency without collapsing typing to zero", () => {
    const plan: LatencyPlan = {
      beforeMs: 500,
      segments: [
        { typing: false, durationMs: 800 },
        { typing: true, durationMs: 2000 },
      ],
      totalMs: 3300,
    };
    expect(compensateLatency(plan, 0)).toBe(plan);
    const reduced = compensateLatency(plan, 1500);
    expect(reduced.beforeMs).toBe(0);
    expect(reduced.segments.every((s) => s.durationMs >= 1)).toBe(true);
    expect(reduced.totalMs).toBeLessThan(plan.totalMs);
    expect(reduced.totalMs).toBe(reduced.beforeMs + reduced.segments.reduce((sum, s) => sum + s.durationMs, 0));

    const huge = compensateLatency(plan, 60_000);
    expect(huge.beforeMs).toBe(0);
    expect(huge.segments.every((s) => s.durationMs >= 1)).toBe(true);
    expect(huge.totalMs).toBeGreaterThan(0);
  });
});
