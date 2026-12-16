import { describe, expect, it } from "vitest";
import {
  confidenceFactor,
  eloDeltas,
  expectedScore,
  scoreVote,
  streakMultiplier,
} from "../src/scoring";

describe("scoring", () => {
  it("clamps confidence to the 50–100% slider", () => {
    expect(confidenceFactor(10)).toBe(0.5);
    expect(confidenceFactor(80)).toBe(0.8);
    expect(confidenceFactor(150)).toBe(1);
  });

  it("awards 100 × confidence for a correct guess", () => {
    expect(scoreVote({ correct: true, confidence: 80, streak: 0 }).points).toBe(80);
    expect(scoreVote({ correct: true, confidence: 50, streak: 0 }).points).toBe(50);
  });

  it("penalises wrong guesses by 50 × confidence", () => {
    expect(scoreVote({ correct: false, confidence: 80, streak: 0 }).points).toBe(-40);
  });

  it("applies and caps the streak multiplier", () => {
    expect(streakMultiplier(0)).toBe(1);
    expect(streakMultiplier(2)).toBeCloseTo(1.2);
    expect(streakMultiplier(50)).toBe(1.5);
    expect(scoreVote({ correct: true, confidence: 100, streak: 2 }).points).toBe(120);
  });
});

describe("elo", () => {
  it("gives equal players a 50/50 expectation", () => {
    expect(expectedScore(1000, 1000)).toBeCloseTo(0.5);
  });

  it("is zero-sum", () => {
    const delta = eloDeltas({ playerRating: 1100, opponentRating: 900, playerWon: true });
    expect(delta.player + delta.opponent).toBe(0);
    expect(delta.player).toBeGreaterThan(0);
  });

  it("punishes a loss to a weaker opponent more", () => {
    const vsWeak = eloDeltas({ playerRating: 1200, opponentRating: 900, playerWon: false }).player;
    const vsStrong = eloDeltas({ playerRating: 1200, opponentRating: 1400, playerWon: false }).player;
    expect(vsWeak).toBeLessThan(vsStrong);
  });
});
