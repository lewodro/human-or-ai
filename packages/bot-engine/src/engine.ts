import type { Difficulty, LatencyPlan, Persona, Tell, TurnMessage } from "@hoa/shared";
import { adversarialGuidance, detectAdversarial, type AdversarialHit } from "./adversarial";
import { scriptedReply } from "./fallback";
import { humanize, sanitize, type HumanizedReply } from "./humanizer";
import { planLatency, planOpeningLatency } from "./latency";
import { ConversationMemory } from "./memory";
import { openingLine, buildSystemPrompt } from "./prompt";
import { CannedProvider } from "./providers/canned";
import type { LlmProvider } from "./providers/types";
import {
  askedQuestion,
  incomingBudget,
  replyWordBudget,
  tameTrailingQuestion,
  type ChatLine,
} from "./replyStyle";
import { Rng } from "./rng";

export interface BotTurn {
  messages: TurnMessage[];
  provider: string;
  adversarial: AdversarialHit[];
  stats: {
    words: number;
    typos: number;
    emoji: number;
    split: boolean;
  };
}

export interface BotEngineOptions {
  provider: LlmProvider;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  onAdversarial?: (hits: AdversarialHit[], playerText: string) => void;
}

/**
 * The model takes real time to answer; subtract that from the simulated typing plan so
 * the client's typing indicator still lands at a believable total pace instead of
 * stacking "model latency + full typing time".
 */
export function compensateLatency(plan: LatencyPlan, elapsedMs: number): LatencyPlan {
  const elapsed = Math.max(0, Math.round(elapsedMs));
  if (elapsed <= 0) return plan;
  let left = elapsed;
  const beforeMs = Math.max(0, plan.beforeMs - left);
  left = Math.max(0, left - plan.beforeMs);
  const segments = plan.segments.map((segment) => {
    const keepRatio = 0.15;
    const reducible = segment.durationMs * (1 - keepRatio);
    const cut = Math.min(left, reducible);
    left -= cut;
    return { ...segment, durationMs: Math.max(1, Math.round(segment.durationMs - cut)) };
  });
  const totalMs = beforeMs + segments.reduce((sum, s) => sum + s.durationMs, 0);
  return { beforeMs, segments, totalMs };
}

function normalizeLine(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9' ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export class BotEngine {
  private provider: LlmProvider;
  private maxTokens: number;
  private temperature: number;
  private timeoutMs: number;
  private onAdversarial?: BotEngineOptions["onAdversarial"];

  constructor(opts: BotEngineOptions) {
    this.provider = opts.provider;
    this.maxTokens = opts.maxTokens ?? 140;
    this.temperature = opts.temperature ?? 0.95;
    this.timeoutMs = opts.timeoutMs ?? 8000;
    this.onAdversarial = opts.onAdversarial;
  }

  async opening(input: {
    persona: Persona;
    difficulty: Difficulty;
    rng: Rng;
    memory?: ConversationMemory;
  }): Promise<BotTurn> {
    const text = openingLine(input.persona);
    const reply = humanize(text, input.persona, input.rng, { maxWords: 8 });
    const messages: TurnMessage[] = reply.messages.map((message) => ({
      text: message,
      latency: planOpeningLatency(input.persona, message, input.difficulty, input.rng),
    }));
    for (const message of messages) input.memory?.add("partner", message.text);
    return {
      messages,
      provider: "scripted",
      adversarial: [],
      stats: reply.stats,
    };
  }

  async respond(input: {
    persona: Persona;
    memory: ConversationMemory;
    playerText: string;
    difficulty: Difficulty;
    rng: Rng;
  }): Promise<BotTurn> {
    const hits = detectAdversarial(input.playerText);
    if (hits.length > 0) this.onAdversarial?.(hits, input.playerText);

    input.memory.add("player", input.playerText);

    const allLines = input.memory.all();
    const alreadySaid = input.memory.partnerLines();
    const historyLines = allLines.slice(0, -1);
    const history: ChatLine[] = historyLines.map((line) => ({ role: line.role, text: line.text }));
    const lastPartner = [...historyLines].reverse().find((line) => line.role === "partner")?.text;
    const lastPartnerAsked = askedQuestion(lastPartner);
    const turnNumber = allLines.length;
    const guide = incomingBudget(input.playerText);
    const maxWords = replyWordBudget(input.persona, guide);

    const system = buildSystemPrompt({
      persona: input.persona,
      memorySummary: input.memory.summary(),
      adversarialGuidance: adversarialGuidance(hits),
      guide,
    });

    // Give the model the recent conversation as real chat turns as well as the summary.
    const chatHistory = historyLines
      .slice(-20)
      .map((line) => ({
        role: line.role === "player" ? ("user" as const) : ("assistant" as const),
        content: line.text,
      }));

    let raw = "";
    let providerName = this.provider.name;
    const startedAt = Date.now();
    const fallbackLine = () =>
      scriptedReply({
        persona: input.persona,
        playerText: input.playerText,
        alreadySaid,
        turn: turnNumber,
        history,
      });

    if (this.provider.name === "canned") {
      raw = fallbackLine();
    } else {
      try {
        raw = await this.provider.complete({
          system,
          messages: [...chatHistory, { role: "user", content: input.playerText }],
          maxTokens: this.maxTokens,
          temperature: this.temperature,
          timeoutMs: this.timeoutMs,
        });
        // A real human doesn't answer every message with another question. If the partner
        // already asked something on their previous line, trim the model's trailing counter.
        if (lastPartnerAsked) raw = tameTrailingQuestion(raw);
      } catch (error) {
        // Keep the game playable, but leave a server-side trace for monitoring.
        console.warn(
          `[bot-engine] ${this.provider.name} failed, using scripted fallback: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
        raw = fallbackLine();
        providerName = "fallback";
      }
    }
    const elapsedMs = Date.now() - startedAt;

    // Guard against a model that parrots one of its own earlier lines verbatim.
    const candidate = normalizeLine(sanitize(raw));
    if (!candidate || alreadySaid.some((line) => normalizeLine(line) === candidate)) {
      raw = fallbackLine();
      providerName = providerName === this.provider.name ? "scripted" : providerName;
    }

    const reply: HumanizedReply = humanize(raw, input.persona, input.rng, { maxWords });

    const messages: TurnMessage[] = reply.messages.map((message, index) => {
      let latency: LatencyPlan = planLatency({
        persona: input.persona,
        replyText: message,
        incomingText: input.playerText,
        difficulty: input.difficulty,
        rng: input.rng,
        continuation: index > 0,
      });
      // The model call already used part of the wall-clock wait; shorten the client plan.
      if (index === 0) latency = compensateLatency(latency, elapsedMs);
      input.memory.add("partner", message);
      return { text: message, latency };
    });

    return {
      messages,
      provider: providerName,
      adversarial: hits,
      stats: reply.stats,
    };
  }
}

/** Post-game tells, derived from what actually happened in the match. */
export function deriveTells(input: {
  truth: "human" | "bot";
  partnerMessages: { text: string; meta?: { latencyMs?: number; typos?: number; words?: number; split?: boolean } }[];
  adversarialCategories: string[];
  difficulty: Difficulty;
}): Tell[] {
  const msgs = input.partnerMessages;
  const n = msgs.length;
  const latencies = msgs.map((m) => m.meta?.latencyMs ?? 0).filter((v) => v > 0);
  const avgLatency = latencies.length ? latencies.reduce((a, b) => a + b, 0) / latencies.length : 0;
  const variance = latencies.length
    ? latencies.reduce((sum, v) => sum + (v - avgLatency) ** 2, 0) / latencies.length
    : 0;
  const stdev = Math.sqrt(variance);
  const typos = msgs.reduce((sum, m) => sum + (m.meta?.typos ?? 0), 0);
  const doubleTexts = msgs.filter((m) => m.meta?.split).length;
  const avgWords = n ? msgs.reduce((sum, m) => sum + (m.meta?.words ?? m.text.split(/\s+/).length), 0) / n : 0;
  const questions = msgs.filter((m) => m.text.includes("?")).length;
  const tells: Tell[] = [];

  if (input.truth === "bot") {
    if (n >= 3 && stdev < 900 && avgLatency > 0) {
      tells.push({
        id: "timing-consistent",
        label: "Suspiciously consistent timing",
        detail: `Replies landed every ~${(avgLatency / 1000).toFixed(1)}s, with almost no variation.`,
        favors: "ai",
        strength: "strong",
      });
    }
    if (n >= 3 && typos === 0) {
      tells.push({
        id: "no-typos",
        label: "Not a single typo",
        detail: `${n} replies, zero typos or corrections.`,
        favors: "ai",
        strength: "medium",
      });
    }
    if (avgWords >= 14) {
      tells.push({
        id: "long-tidy",
        label: "Long, tidy replies",
        detail: `Averaged ${avgWords.toFixed(1)} words per message, always well-formed.`,
        favors: "ai",
        strength: "medium",
      });
    }
    if (n >= 3 && questions >= n - 1) {
      tells.push({
        id: "always-asks",
        label: "Always asked something back",
        detail: "Kept the conversation going perfectly, every single time.",
        favors: "ai",
        strength: "weak",
      });
    }
    if (n >= 4 && doubleTexts === 0) {
      tells.push({
        id: "never-double-texted",
        label: "Never double-texted",
        detail: "Every thought arrived as one clean message.",
        favors: "ai",
        strength: "weak",
      });
    }
    if (input.adversarialCategories.some((c) => c === "math" || c === "code")) {
      tells.push({
        id: "handled-trap",
        label: "Handled your trap suspiciously well",
        detail: "Your math/code bait didn't rattle them for long.",
        favors: "ambiguous",
        strength: "weak",
      });
    }
  } else {
    if (stdev > 1500) {
      tells.push({
        id: "uneven-timing",
        label: "Wildly uneven reply speed",
        detail: `Response times varied by ~${(stdev / 1000).toFixed(1)}s. Very human.`,
        favors: "human",
        strength: "strong",
      });
    }
    if (typos > 0) {
      tells.push({
        id: "typos",
        label: `${typos} typo${typos === 1 ? "" : "s"}`,
        detail: "Humans fat-finger the keyboard. Bots rarely do.",
        favors: "human",
        strength: "medium",
      });
    }
    if (doubleTexts > 0) {
      tells.push({
        id: "double-text",
        label: "Double-texted",
        detail: "Sent a follow-up before you answered.",
        favors: "human",
        strength: "medium",
      });
    }
    if (avgWords < 8) {
      tells.push({
        id: "short-lazy",
        label: "Short, lazy replies",
        detail: `Averaged only ${avgWords.toFixed(1)} words.`,
        favors: "human",
        strength: "weak",
      });
    }
  }

  if (tells.length < 2) {
    tells.push({
      id: "vibes",
      label: "Vibes were inconclusive",
      detail: "No single tell decided it. That's the point of the game.",
      favors: "ambiguous",
      strength: "weak",
    });
  }

  return tells.slice(0, 4);
}
