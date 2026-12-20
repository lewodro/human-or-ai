import type { RevealPayload } from "@hoa/shared";

/**
 * Shareable round results.
 *
 * A result is encoded entirely in the share URL (`/r?t=…`) — no database lookup — so a
 * link posted to X keeps working across restarts, redeploys and multiple instances. The
 * same query powers the dynamic OG image (`/api/og?…`), the share text and the card
 * downloads, so every surface tells the exact same story.
 */

export type SharedTruth = "ai" | "human";
export type SharedGuess = "ai" | "human";

export interface SharedResult {
  truth: SharedTruth;
  guess: SharedGuess;
  /** 0–100 */
  confidence: number;
  points: number;
  streak: number;
  ratingDelta: number;
  /** personal accuracy after the round, 0–100 */
  accuracy?: number;
  /** the partner's last message (what "got you") */
  partnerLine?: string;
  /** the player's last message, for context */
  playerLine?: string;
}

export interface ShareLines {
  partnerLine?: string;
  playerLine?: string;
}

export const MAX_SHARE_LINE = 110;
const MAX_X_LINE = 64;

type QueryInput = URLSearchParams | Record<string, string | string[] | undefined>;

function read(input: QueryInput, key: string): string | null {
  if (input instanceof URLSearchParams) return input.get(key);
  const value = input[key];
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function clampInt(raw: string | null, min: number, max: number, fallback: number): number {
  if (raw === null || raw.trim() === "") return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

/**
 * Collapse whitespace, strip control characters and invisible separators, then cap the
 * length with an ellipsis. Keeps emoji and punctuation intact.
 */
export function cleanLine(raw: string | null | undefined, max = MAX_SHARE_LINE): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f\u200b\u2028\u2029\u202e\u2060\ufeff]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return undefined;
  if (cleaned.length <= max) return cleaned;
  return `${cleaned.slice(0, Math.max(1, max - 1)).trimEnd()}…`;
}

export function isCorrect(result: Pick<SharedResult, "truth" | "guess">): boolean {
  return result.truth === result.guess;
}

/** Build a share payload from a reveal plus the last lines of the conversation. */
export function sharedFromReveal(
  reveal: Pick<RevealPayload, "truth" | "guess" | "confidence" | "points" | "streak" | "ratingDelta" | "accuracy">,
  lines: ShareLines = {},
): SharedResult {
  const result: SharedResult = {
    truth: reveal.truth === "bot" ? "ai" : "human",
    guess: reveal.guess,
    confidence: Math.round(Math.max(0, Math.min(100, reveal.confidence))),
    points: Math.round(reveal.points),
    streak: Math.max(0, Math.round(reveal.streak)),
    ratingDelta: Math.round(reveal.ratingDelta),
    partnerLine: cleanLine(lines.partnerLine),
    playerLine: cleanLine(lines.playerLine),
  };
  if (reveal.accuracy !== undefined) {
    result.accuracy = Math.round(Math.max(0, Math.min(1, reveal.accuracy)) * 100);
  }
  return result;
}

/** Encode a shared result into a compact query string. */
export function sharedToQuery(result: SharedResult): string {
  const params = new URLSearchParams();
  params.set("t", result.truth);
  params.set("g", result.guess);
  params.set("c", String(Math.round(Math.max(0, Math.min(100, result.confidence)))));
  if (result.points) params.set("p", String(Math.round(result.points)));
  if (result.streak) params.set("s", String(Math.round(result.streak)));
  if (result.ratingDelta) params.set("d", String(Math.round(result.ratingDelta)));
  if (result.accuracy !== undefined) params.set("a", String(Math.round(result.accuracy)));
  const partner = cleanLine(result.partnerLine);
  if (partner) params.set("pl", partner);
  const player = cleanLine(result.playerLine);
  if (player) params.set("yl", player);
  return params.toString();
}

/**
 * Decode a shared result from query params. Returns `null` for anything that isn't a
 * real result (missing/bogus truth or guess) so the page can show a generic challenge
 * instead of half-rendered garbage. Numbers are clamped; long strings are capped.
 */
export function sharedFromQuery(input: QueryInput): SharedResult | null {
  const truth = read(input, "t");
  const guess = read(input, "g");
  if (truth !== "ai" && truth !== "human") return null;
  if (guess !== "ai" && guess !== "human") return null;

  const result: SharedResult = {
    truth,
    guess,
    confidence: clampInt(read(input, "c"), 0, 100, 60),
    points: clampInt(read(input, "p"), -1000, 1000, 0),
    streak: clampInt(read(input, "s"), 0, 9999, 0),
    ratingDelta: clampInt(read(input, "d"), -999, 999, 0),
    partnerLine: cleanLine(read(input, "pl")),
    playerLine: cleanLine(read(input, "yl")),
  };
  const accuracy = read(input, "a");
  if (accuracy !== null && accuracy.trim() !== "") {
    result.accuracy = clampInt(accuracy, 0, 100, 0);
  }
  return result;
}

export function sharedPath(result: SharedResult): string {
  return `/r?${sharedToQuery(result)}`;
}

export function sharedUrl(result: SharedResult, origin: string): string {
  return `${origin.replace(/\/+$/, "")}${sharedPath(result)}`;
}

// ── copy ─────────────────────────────────────────────────────────────────────

const guessWord = (guess: SharedGuess): string => (guess === "ai" ? "AI" : "human");
const truthWord = (truth: SharedTruth): string => (truth === "ai" ? "AI" : "a human");

/** "I was 90% sure it was human." — the lead line on cards, with the verdict separate. */
export function shareLead(result: SharedResult): string {
  return `I was ${result.confidence}% sure it was ${guessWord(result.guess)}.`;
}

/** The one-line hook: "I was 90% sure it was human. It was AI." */
export function shareHook(result: SharedResult): string {
  return isCorrect(result) ? `${shareLead(result)} Called it.` : `${shareLead(result)} It was ${truthWord(result.truth)}.`;
}

/** The big card verdict: "IT WAS AI." */
export function shareVerdict(result: SharedResult): string {
  return result.truth === "ai" ? "IT WAS AI." : "IT WAS HUMAN.";
}

export function shareBadge(result: SharedResult): string {
  return isCorrect(result) ? "CALLED IT" : "GOT FOOLED";
}

function pointsLine(result: SharedResult): string {
  const bits: string[] = [];
  if (result.points) bits.push(`${result.points > 0 ? "+" : ""}${result.points} pts`);
  if (result.streak > 1) bits.push(`${result.streak} streak`);
  if (result.ratingDelta) bits.push(`rating ${result.ratingDelta > 0 ? "+" : ""}${result.ratingDelta}`);
  return bits.join(" · ");
}

/** Tweet body (no URL — the link goes in X's `url` parameter so the card unfurls). */
export function xShareText(result: SharedResult): string {
  const lines = [shareHook(result)];
  const quote = cleanLine(result.partnerLine, MAX_X_LINE);
  if (quote) lines.push("", `Their last message: "${quote}"`);
  const score = pointsLine(result);
  if (score) lines.push("", score);
  lines.push("", "Can you tell who's real? 60 seconds, one stranger.");
  return lines.join("\n");
}

/** Plain text for copy-to-clipboard / native share, including the share link. */
export function resultShareText(result: SharedResult, url: string): string {
  return `${xShareText(result)}\n\n${url}`;
}

export function xShareIntentUrl(result: SharedResult, url: string): string {
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(xShareText(result))}&url=${encodeURIComponent(url)}`;
}
