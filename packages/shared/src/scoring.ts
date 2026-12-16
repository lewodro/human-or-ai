export const CONFIDENCE_MIN = 50;
export const CONFIDENCE_MAX = 100;
export const START_RATING = 1000;
export const STREAK_STEP = 0.1;
export const STREAK_CAP = 5;

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** Confidence slider is 50–100%, expressed as a 0.5–1.0 factor. */
export function confidenceFactor(confidencePct: number): number {
  return clamp(confidencePct, CONFIDENCE_MIN, CONFIDENCE_MAX) / 100;
}

export function streakMultiplier(streak: number): number {
  return 1 + Math.min(Math.max(streak, 0), STREAK_CAP) * STREAK_STEP;
}

/**
 * Correct: +100 × confidence. Wrong: −50 × confidence.
 * Both scaled by the streak multiplier.
 */
export function scoreVote(input: {
  correct: boolean;
  confidence: number;
  streak: number;
}): { points: number; multiplier: number } {
  const base = input.correct ? 100 : -50;
  const multiplier = streakMultiplier(input.streak);
  return {
    points: Math.round(base * confidenceFactor(input.confidence) * multiplier),
    multiplier,
  };
}

export function expectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
}

/** Zero-sum Elo update. `a` is the player, `b` is the bot persona. */
export function eloDeltas(input: {
  playerRating: number;
  opponentRating: number;
  playerWon: boolean;
  k?: number;
}): { player: number; opponent: number } {
  const k = input.k ?? 32;
  const expected = expectedScore(input.playerRating, input.opponentRating);
  const actual = input.playerWon ? 1 : 0;
  const delta = Math.round(k * (actual - expected));
  return { player: delta, opponent: -delta };
}
