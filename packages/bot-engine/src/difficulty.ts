import type { Difficulty } from "@hoa/shared";

/**
 * Target: keep the game hard to read.
 * New players start on hard (full human messiness); winners stay on hard,
 * struggling players get easier opponents so nobody gets stuck.
 */
export function tierFromAccuracy(input: { games: number; correct: number }): Difficulty {
  const { games, correct } = input;
  if (games < 3) return "hard";
  const accuracy = correct / games;
  if (accuracy >= 0.68) return "hard";
  if (accuracy <= 0.4) return "easy";
  return "medium";
}

export function difficultyLabel(difficulty: Difficulty): string {
  return difficulty === "easy" ? "talkative" : difficulty === "medium" ? "ordinary" : "elusive";
}
