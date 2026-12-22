import type { Persona } from "@hoa/shared";
import { Rng } from "./rng";
import type { IncomingTone } from "./replyStyle";

export interface HumanizedReply {
  messages: string[];
  stats: {
    words: number;
    typos: number;
    emoji: number;
    split: boolean;
  };
}

const AI_LEAK =
  /\b(as an ai|as a language model|i'?m an ai|i am an ai|i'?m a language model|openai|deepseek|llama|anthropic|i don'?t have feelings|as a bot|how can i (?:help|assist)|happy to help|glad to help|i'?m here to help|let me know if (?:you|there)|feel free to ask|hope (?:this|that) helps|great question)\b/i;

export function hasAiLeak(text: string): boolean {
  return AI_LEAK.test(text);
}

const FALLBACKS = {
  low: ["lol idk", "yeah probably", "wait what", "hmm true"],
  medium: ["hmm not sure honestly", "yeah that makes sense", "idk, what about you"],
  high: ["honestly no idea, but that's interesting", "wait really? tell me more", "hmm i never thought about that"],
};

/** The AI partner only ever uses the crying emoji — other emojis read as "AI trying to be quirky". */
const EMOJIS = ["😭"];

const EMOJI_RE = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu;

/** Remove any emoji except 😭 (used on model output and before the humanizer adds its own). */
export function stripOtherEmojis(text: string): string {
  return text
    .replace(EMOJI_RE, (match) => (match === "😭" ? match : ""))
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([,.!?])/g, "$1")
    .trim();
}

const COMMON_TYPOS: Record<string, string> = {
  the: "teh",
  you: "yuo",
  just: "jsut",
  what: "waht",
  because: "bc",
  probably: "prob",
  definitely: "definately",
  their: "there",
  your: "you're",
  though: "tho",
  okay: "ok",
  about: "abt",
  with: "wif",
  have: "hav",
  dont: "dont",
  "i'm": "im",
  really: "rly",
  something: "smth",
  tomorrow: "tmrw",
};

const CONFUSIONS: [RegExp, string][] = [
  [/\btheir\b/i, "they're"],
  [/\bthere\b/i, "their"],
  [/\byour\b/i, "you're"],
  [/\bits\b/i, "it's"],
  [/\bto\b/i, "too"],
];

export function sanitize(raw: string): string {
  let t = raw.trim();
  t = t.replace(/```[\s\S]*?```/g, " ");
  t = t.replace(/`([^`]*)`/g, "$1");
  t = t.replace(/^\s{0,3}#{1,6}\s+/gm, "");
  t = t.replace(/^\s*(?:[-*•]|\d+[.)])\s+/gm, "");
  t = t.replace(/\*\*([^*]+)\*\*/g, "$1");
  t = t.replace(/\*([^*]+)\*/g, "$1");
  t = t.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  t = t.replace(/^>\s?/gm, "");
  t = t.replace(/\s*\n+\s*/g, " ");
  t = t.replace(/\s+/g, " ").trim();
  t = t.replace(/^(as an? (ai|language model|assistant)[^.!?]*[.!?]?\s*)/i, "");
  t = t.replace(/^i'?m an? (ai|language model|assistant)[^.!?]*[.!?]?\s*/i, "");
  t = t.replace(/^(sure|certainly|of course)[,!.]?\s+/i, "");
  t = t.replace(/^(?:(?:that'?s|what)\s+)?(?:a\s+)?(?:great|good|interesting|excellent)\s+question[^.!?]*[.!?]?\s*/i, "");
  return t.trim();
}

export function capWords(text: string, maxWords: number): string {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return text;
  const sentences = text.match(/[^.!?]+[.!?]*/g) ?? [text];
  let kept = "";
  for (const sentence of sentences) {
    const candidate = `${kept}${sentence}`.trim();
    if (candidate.split(/\s+/).length <= maxWords) kept = candidate;
    else break;
  }
  if (kept.trim()) return kept.trim();
  return words
    .slice(0, maxWords)
    .join(" ")
    .replace(/[,;:\-–]\s*$/, "")
    .replace(/\b(and|but|so|because|that|which|if|when|or)$/i, "")
    .trim();
}

function applyStyle(
  text: string,
  persona: Persona,
  rng: Rng,
  mirror?: Pick<IncomingTone, "allLowercase" | "unpunctuated">,
): string {
  const style = persona.style;
  let t = text;

  // Mirroring wins over the persona's default casing/punctuation so a proper-typing
  // player doesn't suddenly get lowercased tiny-text back (and vice versa).
  const forceLowercase = mirror ? mirror.allLowercase : style.lowercase;
  const punctuation = mirror ? (mirror.unpunctuated ? "minimal" : "normal") : style.punctuation;

  if (forceLowercase) {
    t = t.replace(/\bI\b/g, "i").replace(/\bI'm\b/g, "i'm").replace(/\bI've\b/g, "i've").toLowerCase();
  }

  if (punctuation === "minimal") {
    t = t.replace(/\.+(?=\s|$)/g, "").replace(/!{2,}/g, "!").replace(/,/g, "");
  } else if (punctuation === "expressive" && rng.chance(0.35)) {
    t = t.replace(/\.(?=\s|$)/, rng.pick(["...", "!", "!!"]));
  }

  // Slang is intentionally never injected: random country-specific words read as
  // caricatures ("gezellig nm u huh"). Tone mirroring + the model handle vocabulary.
  return t.replace(/\s+/g, " ").trim();
}

function applyTypos(text: string, rate: number, rng: Rng): { text: string; count: number } {
  let count = 0;
  const words = text.split(" ");
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const bare = word.replace(/[^A-Za-z']/g, "");
    if (bare.length < 3 || !rng.chance(rate)) continue;

    const lower = bare.toLowerCase();
    let typo: string;
    if (COMMON_TYPOS[lower] && rng.chance(0.5)) {
      typo = COMMON_TYPOS[lower];
    } else if (rng.int(0, 2) === 0 && bare.length > 3) {
      const idx = rng.int(1, bare.length - 2);
      typo = bare.slice(0, idx) + bare[idx + 1] + bare[idx] + bare.slice(idx + 2);
    } else if (rng.int(0, 1) === 0) {
      const idx = rng.int(1, bare.length - 1);
      typo = bare.slice(0, idx) + bare.slice(idx + 1);
    } else {
      const idx = rng.int(1, bare.length - 1);
      typo = bare.slice(0, idx) + bare[idx] + bare.slice(idx);
    }
    words[i] = word.replace(bare, typo);
    count++;
  }
  return { text: words.join(" "), count };
}

function maybeCorrection(text: string, rng: Rng): string {
  if (!rng.chance(0.12)) return text;
  for (const [pattern, fix] of CONFUSIONS) {
    if (pattern.test(text)) return `${text} *${fix}`;
  }
  return text;
}

function splitMessage(text: string, rng: Rng): string[] {
  const words = text.split(/\s+/);
  if (words.length < 8 || !rng.chance(0.22)) return [text];

  // prefer splitting after punctuation near the middle
  const mid = text.slice(0, Math.floor(text.length * 0.55));
  const breakpoints = [...mid.matchAll(/[,.!?]\s/g)];
  let index: number;
  if (breakpoints.length > 0) {
    const last = breakpoints[breakpoints.length - 1];
    index = (last.index ?? 0) + last[0].length;
  } else {
    index = mid.lastIndexOf(" ");
  }
  if (index < 8 || index > text.length - 4) return [text];
  return [text.slice(0, index).trim(), text.slice(index).trim()];
}

export function humanize(
  raw: string,
  persona: Persona,
  rng: Rng,
  opts: { maxWords?: number; mirror?: Pick<IncomingTone, "allLowercase" | "unpunctuated"> } = {},
): HumanizedReply {
  const maxWords = opts.maxWords ?? Math.max(6, Math.min(30, Math.round(persona.style.avgWords * 1.3)));
  let text = capWords(stripOtherEmojis(sanitize(raw)), maxWords);

  if (!text || AI_LEAK.test(text)) {
    text = rng.pick(FALLBACKS[persona.style.effort]);
  }

  text = applyStyle(text, persona, rng, opts.mirror);

  const typo = applyTypos(text, persona.style.typoRate, rng);
  let typos = typo.count;
  text = typo.text;

  if (typos > 0) text = maybeCorrection(text, rng);

  let emoji = 0;
  if (rng.chance(persona.style.emojiRate) && !text.includes("😭")) {
    text = `${text} ${rng.pick(EMOJIS)}`.trim();
    emoji = 1;
  }

  const messages = splitMessage(text, rng).filter((m) => m.trim().length > 0);
  const finalMessages = messages.length > 0 ? messages : [rng.pick(FALLBACKS[persona.style.effort])];

  return {
    messages: finalMessages,
    stats: {
      words: finalMessages.join(" ").split(/\s+/).filter(Boolean).length,
      typos,
      emoji,
      split: finalMessages.length > 1,
    },
  };
}
