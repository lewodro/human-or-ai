import { afterEach, describe, expect, it, vi } from "vitest";
import { OpenAICompatibleProvider } from "../src/providers/openai";
import { DeepSeekProvider } from "../src/providers/deepseek";
import { providerFromEnv } from "../src/providers/index";
import { buildSystemPrompt } from "../src/prompt";
import { createPersona } from "../src/persona";
import { BotEngine, HISTORY_WINDOW, compensateLatency } from "../src/engine";
import { ConversationMemory } from "../src/memory";
import { Rng } from "../src/rng";
import { incomingBudget, incomingTone, replyWordBudget, tameTrailingQuestion } from "../src/replyStyle";
import type { LlmProvider } from "../src/providers/types";
import type { LatencyPlan, Persona } from "@hoa/shared";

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

describe("DeepSeekProvider", () => {
  it("calls the DeepSeek chat API with a 60-token default and returns the reply", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ choices: [{ message: { content: "  florida wbu  " } }] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const provider = new DeepSeekProvider({ apiKey: "sk-deepseek-test" });
    const text = await provider.complete({
      system: "You are Tess.",
      messages: [{ role: "user", content: "where u from" }],
    });

    expect(provider.name).toBe("deepseek");
    expect(text).toBe("florida wbu");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.deepseek.com/chat/completions");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer sk-deepseek-test");
    const body = JSON.parse(String(init.body)) as {
      model: string;
      max_tokens: number;
      temperature: number;
      stream: boolean;
      messages: { role: string; content: string }[];
    };
    expect(body.model).toBe("deepseek-chat");
    expect(body.max_tokens).toBe(60);
    expect(body.temperature).toBe(0.95);
    expect(body.stream).toBe(false);
    expect(body.messages).toEqual([
      { role: "system", content: "You are Tess." },
      { role: "user", content: "where u from" },
    ]);
  });

  it("aborts cleanly when DeepSeek times out", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
          }),
      ),
    );
    const provider = new DeepSeekProvider({ apiKey: "k", timeoutMs: 20 });
    await expect(provider.complete({ system: "s", messages: [{ role: "user", content: "hi" }] })).rejects.toThrow();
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
    // A missing key never crashes: explicit deepseek falls back to the canned provider.
    expect(providerFromEnv({ LLM_PROVIDER: "deepseek" }).name).toBe("canned");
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
    const prompt = buildSystemPrompt({ persona, tone: incomingTone("hey where u from") });
    expect(prompt).toContain(persona.region);
    expect(prompt).toContain(persona.city);
    expect(prompt).toContain("60-second");
    expect(prompt.toLowerCase()).toContain("where you're from");
    expect(prompt).not.toMatch(/as an assistant|helpful assistant/);
    // Compact prompt: no duplicated chat transcript, includes the persona's grounded context.
    expect(prompt.length).toBeLessThan(3600);
    expect(prompt).not.toContain("Recent chat:");
    expect(prompt).toContain(persona.situation!);
    expect(prompt).toMatch(/mirror their tone/i);
    expect(prompt).toContain("How can I help");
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

    // With a reply, a slow API call still leaves a short length-scaled human pause.
    const short = compensateLatency(plan, 60_000, "idk");
    const longer = compensateLatency(plan, 60_000, "honestly i have no idea what you mean");
    expect(short.totalMs).toBeGreaterThanOrEqual(550);
    expect(longer.totalMs).toBeGreaterThan(short.totalMs);
    expect(short.totalMs).toBe(short.beforeMs + short.segments.reduce((sum, s) => sum + s.durationMs, 0));
  });
});

/** Persona with every random post-processing layer turned off, so tests are exact. */
function plainPersona(): Persona {
  const base = createPersona({ seed: 12345, difficulty: "medium" });
  return {
    ...base,
    archetype: "guarded",
    style: {
      ...base.style,
      lowercase: true,
      punctuation: "minimal",
      slang: [],
      emojiRate: 0,
      typoRate: 0,
      avgWords: 6,
      effort: "low",
    },
  };
}

describe("reply shaping", () => {
  it("mirrors short incoming messages with a small word budget", () => {
    const persona = plainPersona();
    const greeting = incomingBudget("hii");
    expect(greeting.greetingOnly).toBe(true);
    expect(greeting.maxWords).toBeLessThanOrEqual(5);
    expect(incomingBudget("wsp").whatsUp).toBe(true);
    expect(incomingBudget("hey what's up").greetingOnly).toBe(true);
    expect(incomingBudget("hey how are you").howAreYou).toBe(true);
    const where = incomingBudget("where u from");
    expect(where.terse).toBe(true);
    expect(replyWordBudget(persona, where)).toBeLessThanOrEqual(5);
    const long = incomingBudget(
      "so i was thinking about what happened yesterday at the store when you walked in with your friend",
    );
    expect(long.maxWords).toBeGreaterThan(where.maxWords);
    expect(replyWordBudget(persona, long)).toBeLessThanOrEqual(long.maxWords);
  });

  it("trims a trailing question when the partner already asked one", () => {
    expect(tameTrailingQuestion("what about you?")).toBe("wbu");
    expect(tameTrailingQuestion("im good, how about you?")).toBe("im good");
    expect(tameTrailingQuestion("im a line cook. How about you?")).toBe("im a line cook.");
    expect(tameTrailingQuestion("florida wbu")).toBe("florida wbu");
    expect(tameTrailingQuestion("no idea lol")).toBe("no idea lol");
  });

  it("puts persona-specific few-shot examples and length rules in the prompt", () => {
    const persona = createPersona({ seed: 12345, difficulty: "medium" });
    const prompt = buildSystemPrompt({ persona, tone: incomingTone("hey where u from") });
    expect(prompt.toLowerCase()).toContain(`${persona.region.toLowerCase()} wbu`);
    expect(prompt.toLowerCase()).toContain("nm u?");
    expect(prompt).toContain("words or fewer");
    expect(prompt).toContain("Stranger: where u from");
    expect(prompt).toContain("Do NOT ask a question back every message");
  });

  it("describes the player's texting style so the model can mirror it", () => {
    const persona = createPersona({ seed: 12345, difficulty: "medium" });
    const casual = buildSystemPrompt({ persona, tone: incomingTone("hey where u from") });
    expect(casual).toContain("all lowercase, no capitals");
    expect(casual).toContain("no punctuation");
    const formal = buildSystemPrompt({ persona, tone: incomingTone("Hello, how are you today?") });
    expect(formal).toContain("normal capitalization");
    expect(formal).toContain("uses punctuation");
  });
});

describe("BotEngine reply shaping", () => {
  it("sends only the compact sliding window of recent history and caps tokens at 60", async () => {
    const calls: { system: string; messages: { role: string; content: string }[]; maxTokens?: number }[] = [];
    const provider: LlmProvider = {
      name: "fake",
      async complete(request) {
        calls.push(request);
        return "yeah same";
      },
    };
    const persona = plainPersona();
    const memory = new ConversationMemory(persona.facts);
    const engine = new BotEngine({ provider });
    for (let i = 0; i < 14; i++) {
      memory.add("player", `player line ${i}`);
      memory.add("partner", `partner line ${i}`);
    }

    await engine.respond({ persona, memory, playerText: "latest question", difficulty: "hard", rng: new Rng(1) });

    expect(calls).toHaveLength(1);
    const sent = calls[0];
    expect(sent.messages).toHaveLength(HISTORY_WINDOW + 1);
    expect(sent.messages[sent.messages.length - 1]).toEqual({ role: "user", content: "latest question" });
    expect(sent.messages[0].content).toBe("player line 10");
    expect(sent.system).not.toContain("player line 0");
    expect(sent.system).not.toContain("Recent chat:");
    expect(sent.maxTokens).toBe(60);
  });

  it("uses the provider for the opening line and falls back cleanly when it fails", async () => {
    const seen: { maxTokens?: number; system: string }[] = [];
    const provider: LlmProvider = {
      name: "fake",
      async complete(request) {
        seen.push({ maxTokens: request.maxTokens, system: request.system });
        return "  Heyy!  ";
      },
    };
    const persona = plainPersona();
    const memory = new ConversationMemory(persona.facts);
    const engine = new BotEngine({ provider, maxTokens: 60 });
    const opening = await engine.opening({ persona, difficulty: "hard", rng: new Rng(2), memory });
    expect(opening.provider).toBe("fake");
    expect(opening.messages.map((m) => m.text).join(" ").toLowerCase()).toContain("heyy");
    expect(seen[0].maxTokens).toBe(20);
    expect(seen[0].system).toContain(persona.situation!);
    expect(memory.partnerLines().length).toBe(opening.messages.length);

    const failing: LlmProvider = {
      name: "broken",
      async complete() {
        throw new Error("timeout");
      },
    };
    const fallback = await new BotEngine({ provider: failing }).opening({
      persona,
      difficulty: "hard",
      rng: new Rng(2),
    });
    expect(fallback.provider).toBe("fallback");
    expect(fallback.messages.length).toBeGreaterThan(0);
    expect(fallback.messages[0].text).toMatch(/^(hey|yo|hi|sup|hiya|hey there|hey whats up|hey hows it going|hi whats up)$/i);
  });

  it("drops a back-to-back counter-question from the model", async () => {
    const replies = ["texas wbu", "im a line cook, how about you?"];
    let i = 0;
    const provider: LlmProvider = {
      name: "fake",
      async complete() {
        return replies[Math.min(i++, replies.length - 1)];
      },
    };
    const persona = plainPersona();
    const memory = new ConversationMemory(persona.facts);
    const engine = new BotEngine({ provider });

    const first = await engine.respond({ persona, memory, playerText: "where u from", difficulty: "medium", rng: new Rng(1) });
    expect(first.provider).toBe("fake");
    expect(first.messages.map((m) => m.text).join(" ").toLowerCase()).toBe("texas wbu");

    const second = await engine.respond({ persona, memory, playerText: "what do you do", difficulty: "medium", rng: new Rng(2) });
    expect(second.provider).toBe("fake");
    expect(second.messages.map((m) => m.text).join(" ").toLowerCase()).toBe("im a line cook");
  });

  it("caps a long model answer when the player only said hi", async () => {
    const provider: LlmProvider = {
      name: "fake",
      async complete() {
        return "Honestly I work as a line cook at a diner downtown and I really enjoy cooking for people every single day.";
      },
    };
    const persona = plainPersona();
    const engine = new BotEngine({ provider });
    const turn = await engine.respond({
      persona,
      memory: new ConversationMemory(persona.facts),
      playerText: "hii",
      difficulty: "medium",
      rng: new Rng(5),
    });
    const text = turn.messages.map((m) => m.text).join(" ").toLowerCase();
    expect(text.split(/\s+/).length).toBeLessThanOrEqual(5);
    expect(text).not.toContain("cooking for people");
  });
});
