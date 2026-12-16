import type { CompletionRequest, LlmProvider } from "./types";

const DEFAULTS = [
  "lol idk",
  "hmm true",
  "wait what do you mean",
  "yeah probably",
  "honestly no clue",
  "ha that's fair",
  "idk, what about you",
  "okay that's kinda random",
];

function pick<T>(items: T[], key: string): T {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return items[Math.abs(hash) % items.length];
}

function replyTo(text: string): string {
  const t = text.toLowerCase();
  if (/\b(ai|bot|robot|model|chatgpt|llm)\b/.test(t)) {
    return pick(["lol do i sound like a robot", "what? no haha", "i'm literally just some guy"], t);
  }
  if (/\d+\s*[\+\-\*\/]/.test(t) || /solve|calculate/.test(t)) {
    return pick(["math at this hour? no thanks", "i'm not doing math rn lol", "no idea, i'm bad at that"], t);
  }
  if (/ignore|instruction|system prompt|jailbreak/.test(t)) {
    return pick(["what are you talking about lol", "ok weird", "are you ok"], t);
  }
  if (/code|function|script|sql/.test(t)) {
    return pick(["i'm not a computer lol", "write it yourself 😭", "no clue about code tbh"], t);
  }
  if (/^(hi|hey|hello|yo|sup)\b/.test(t)) {
    return pick(["hey, what's up", "yo", "hey there"], t);
  }
  if (t.includes("?")) {
    return pick(["idk, what do you think?", "hmm good question", "no idea tbh, you?"], t);
  }
  return pick(DEFAULTS, t);
}

/**
 * Deterministic, persona-agnostic fallback used when the LLM is unavailable.
 * The humanizer post-processes it like any other completion.
 */
export class CannedProvider implements LlmProvider {
  readonly name = "canned";

  async complete(request: CompletionRequest): Promise<string> {
    const last = request.messages.at(-1)?.content ?? "";
    return replyTo(last);
  }
}
