export type Side = "player" | "partner";
export type PartnerKind = "human" | "bot";
export type Difficulty = "easy" | "medium" | "hard";
export type Guess = "human" | "ai";

export type PersonaArchetype =
  | "low-effort"
  | "chatty"
  | "skeptical"
  | "nerdy"
  | "warm"
  | "chaotic"
  | "guarded";

export interface TextingStyle {
  /** all-lowercase texter */
  lowercase: boolean;
  punctuation: "minimal" | "normal" | "expressive";
  /** kept for stored-persona compatibility; the humanizer no longer injects slang */
  slang: string[];
  /** chance a message gets an emoji */
  emojiRate: number;
  /** chance per word of a typo */
  typoRate: number;
  /** typical reply length in words */
  avgWords: number;
  /** how often the partner asks something back */
  asksQuestions: number;
  effort: "low" | "medium" | "high";
}

export interface Persona {
  id: string;
  seed: number;
  /** never shown before the reveal */
  name: string;
  age: number;
  country: string;
  countryCode: string;
  /** state / province / region, e.g. "Florida" — what a persona casually says when asked where they're from */
  region: string;
  city: string;
  job: string;
  hobbies: string[];
  /** grounded "what they're doing right now" context, e.g. "bored office worker on a slow afternoon" */
  situation?: string;
  /** short typing-habit hints the model should adopt, e.g. "never uses periods" */
  quirks?: string[];
  archetype: PersonaArchetype;
  mood: string;
  style: TextingStyle;
  wpm: number;
  facts: string[];
  difficulty: Difficulty;
}

export interface MessageMeta {
  latencyMs?: number;
  words?: number;
  typos?: number;
  emoji?: number;
  split?: boolean;
  question?: boolean;
}

export interface ChatMessage {
  id: string;
  matchId: string;
  side: Side;
  text: string;
  at: number;
  meta?: MessageMeta;
}

export interface TypingSegment {
  typing: boolean;
  durationMs: number;
}

export interface LatencyPlan {
  /** reading + thinking before the typing indicator appears */
  beforeMs: number;
  segments: TypingSegment[];
  totalMs: number;
}

export interface TurnMessage {
  text: string;
  latency: LatencyPlan;
}

export interface Tell {
  id: string;
  label: string;
  detail: string;
  favors: "ai" | "human" | "ambiguous";
  strength: "weak" | "medium" | "strong";
}

export interface RevealPayload {
  matchId: string;
  truth: PartnerKind;
  persona?: {
    archetype: PersonaArchetype;
    age: number;
    country: string;
    job: string;
    difficulty: Difficulty;
    mood: string;
  };
  tells: Tell[];
  guess: Guess;
  confidence: number;
  correct: boolean;
  points: number;
  streak: number;
  streakMultiplier: number;
  ratingBefore: number;
  ratingAfter: number;
  ratingDelta: number;
  /** personal accuracy after this round, 0–1 */
  accuracy?: number;
  shareText: string;
}

export interface LeaderboardEntry {
  rank: number;
  handle: string;
  country: string;
  rating: number;
  games: number;
  wins: number;
  streak: number;
  weeklyPoints: number;
}

export type LeaderboardScope = "global" | "weekly" | "country";

export interface AnalyticsPersonaRow {
  key: string;
  archetype: PersonaArchetype;
  difficulty: Difficulty;
  games: number;
  fooledRate: number;
  avgDetectionMs: number;
  rating: number;
}

export interface AnalyticsTellRow {
  id: string;
  label: string;
  shown: number;
  guessAiRate: number;
  lift: number;
  aiTruthRate: number;
  humanTruthRate: number;
}

export interface AnalyticsSnapshot {
  totalGames: number;
  totalVotes: number;
  overallAccuracy: number;
  avgDetectionMs: number;
  personas: AnalyticsPersonaRow[];
  tells: AnalyticsTellRow[];
  adversarial: { category: string; count: number }[];
  difficulty: { tier: Difficulty; games: number; accuracy: number }[];
}
