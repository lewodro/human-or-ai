import type { Persona } from "@hoa/shared";

export interface ChatLine {
  role: "player" | "partner";
  text: string;
}

/**
 * How a human would actually answer a text this size.
 * Shared by the prompt builder, the humanizer cap and the scripted fallback so the
 * AI partner mirrors the other person's energy instead of writing paragraphs at a
 * "hi".
 */
export interface ReplyGuide {
  /** max words the partner's reply should use */
  maxWords: number;
  /** the message is only a greeting: hi / hii / hey / yo / wsp / sup / whats up */
  greetingOnly: boolean;
  /** the message asks what's up / what are you doing */
  whatsUp: boolean;
  /** the message is very short (<= 3 words) */
  terse: boolean;
  /** the message asks how you are */
  howAreYou: boolean;
}

const GREETING_ONLY =
  /^(?:h+i+|h+e+y+|h+e+l+o+|h+i+y+a+|h+e+l+a+|y+o+|s+u+p+|w+s+p+|w+a+s+s+u+p+|h+o+l+a+|g+m+|good (?:morning|evening|afternoon|night)|morning|what'?s up|whats up|what up|whaddup|wud up)(?:[\s,!?.]*(?:u|you|there|yall|guys|man|bro|dude|fam|everyone|ppl))*[\s,!?.]*$/i;

const GREETING_PLUS_SMALL =
  /^(?:h+i+|h+e+y+|h+e+l+o+|h+i+y+a+|y+o+|s+u+p+|w+s+p+)\b[\s,!.]*(?:(?:how (?:are|r) (?:u|you)|how'?s it going|hows it going)|(?:wyd|what'?s up|whats up|what u doing|what are you doing|what you up to|what r u doing))[\s?!.]*$/i;

const WHATS_UP_ONLY =
  /^(?:wsp|wassup|what'?s up|whats up|what up|whaddup|wud up|sup|wyd|wuu2|what u doing|what are you doing|what r u doing|what you up to|what u up to|whats good|what'?s good|how's it going|hows it going)\b[\s?!.]*(?:u|you|there)?[\s?!.]*$/i;

const HOW_ARE_YOU =
  /\b(how are you|how r u|how are u|how r you|hows it going|how'?s it going|how u doing|how you doing|how are ya|how's your day|hows your day|how was your day|you good|u good|you ok|u ok|you okay|u okay|you alright|u alright)\b/i;

const HOW_ARE_YOU_ONLY =
  /^(?:h+i+|h+e+y+|h+e+l+o+|h+i+y+a+|y+o+|s+u+p+|w+s+p+|good (?:morning|evening|afternoon|night)|morning)?[\s,!.]*(?:so\s+)?(?:how are you|how r u|how are u|how r you|hows it going|how'?s it going|how u doing|how you doing|how are ya|how's your day|hows your day|how was your day|you good|u good|you ok|u ok|you okay|u okay|you alright|u alright)[\s?!.,]*(?:today|rn|btw|lol)?[\s?!.,]*$/i;

const GREETING_PREFIX =
  /^(?:h+i+|h+e+y+|h+e+l+o+|h+i+y+a+|h+e+y+y+|y+o+|s+u+p+|h+e+y there|hi there|good (?:morning|evening|afternoon|night)|what'?s up|whats up|what up)\b[\s,!.]*(.*)$/s;

export { GREETING_PREFIX, HOW_ARE_YOU, HOW_ARE_YOU_ONLY };

export interface IncomingTone {
  /** every letter in the player's message is lowercase */
  allLowercase: boolean;
  /** the player used none of . ! ? */
  unpunctuated: boolean;
  /** ALL CAPS or repeated exclamation marks */
  hyped: boolean;
  /** compact instruction included in the system prompt */
  description: string;
}

/**
 * Reads the player's texting style so the model (and the humanizer) can mirror it:
 * casing, punctuation, energy. Length is handled separately by `incomingBudget`.
 */
export function incomingTone(playerText: string): IncomingTone {
  const text = playerText.trim();
  const letters = text.replace(/[^A-Za-z]/g, "");
  const hasUpper = /[A-Z]/.test(letters);
  const hasLower = /[a-z]/.test(letters);
  const allLowercase = hasLower && !hasUpper;
  const unpunctuated = !/[.!?]/.test(text);
  const hyped = /!{2,}/.test(text) || /[A-Z]{4,}/.test(letters);
  const casing = allLowercase ? "all lowercase, no capitals" : hasUpper && !hasLower ? "ALL CAPS" : "normal capitalization";
  const punctuation = unpunctuated ? "no punctuation" : "uses punctuation";
  const energy = hyped ? "high energy" : "calm energy";
  return {
    allLowercase,
    unpunctuated,
    hyped,
    description: `They type ${casing}, ${punctuation}, ${energy}. Mirror their casing, punctuation, length and energy without becoming formal.`,
  };
}

export function incomingBudget(playerText: string): ReplyGuide {
  const text = playerText.trim();
  const words = text.split(/\s+/).filter(Boolean).length;
  const howAreYou = HOW_ARE_YOU_ONLY.test(text) || /^(?:h+i+|h+e+y+|h+e+l+o+|y+o+|w+s+p+|s+u+p+)[\s,!.]*(?:how are you|how r u|how are u|how u doing|how you doing|how'?s it going|hows it going)[\s?!.]*$/i.test(text);
  const whatsUp = WHATS_UP_ONLY.test(text) && !HOW_ARE_YOU_ONLY.test(text);
  const greetingOnly =
    howAreYou || WHATS_UP_ONLY.test(text) || GREETING_ONLY.test(text) || GREETING_PLUS_SMALL.test(text);
  const terse = words <= 3;

  let maxWords: number;
  if (greetingOnly) maxWords = 5;
  else if (words <= 3) maxWords = 6;
  else if (words <= 7) maxWords = 9;
  else if (words <= 14) maxWords = 14;
  else maxWords = 18;

  return { maxWords, greetingOnly, whatsUp, terse, howAreYou };
}

/** Max words the humanizer may keep for this reply, based on the persona and the incoming message. */
export function replyWordBudget(persona: Persona, guide: ReplyGuide): number {
  const personaCap = Math.max(6, Math.min(30, Math.round(persona.style.avgWords * 1.3)));
  const effort = persona.style.effort;
  const cap =
    effort === "low"
      ? Math.min(personaCap, Math.max(3, guide.maxWords - 1))
      : Math.min(personaCap, guide.maxWords);
  return Math.max(3, cap);
}

/** True when the partner's previous line already asked something — avoid stacking questions. */
export function askedQuestion(text: string | undefined): boolean {
  if (!text) return false;
  return /\?/.test(text) || /\b(wbu|hbu|wyd|what about you|how about you|u good|you good)\b/i.test(text);
}

/**
 * LLM replies sometimes end with "how about you?" after every single message. When the
 * previous partner line already asked something, drop the trailing counter-question — or
 * shrink a pure counter-question into a tiny "wbu".
 */
export function tameTrailingQuestion(raw: string): string {
  const text = raw.trim();
  if (!text) return text;
  if (/^(?:and |so |what about |how about )?(?:you|u|yourself|wbu|hbu|u\?|you\?)[\s?.!]*$/i.test(text)) {
    return "wbu";
  }
  const sentences = text.match(/[^.!?]+[.!?]*/g) ?? [text];
  if (sentences.length > 1) {
    const last = sentences[sentences.length - 1];
    if (/\?/.test(last)) {
      const rest = sentences.slice(0, -1).join("").trim();
      if (rest && !/\?/.test(rest)) return rest;
    }
  }
  const m = text.match(
    /^(.*?\S)[,;]?\s*(?:and |so |but )?(?:what about|how about)\s+(?:you|u)\??[\s.!?]*$/i,
  );
  if (m && m[1].trim()) return m[1].replace(/[,;]$/, "").trim();
  const m2 = text.match(/^(.*?\S)[,;]\s*(?:wbu|hbu|u\?|you\?)[\s.!?]*$/i);
  if (m2 && m2[1].trim()) return m2[1].replace(/[,;]$/, "").trim();
  return text;
}
