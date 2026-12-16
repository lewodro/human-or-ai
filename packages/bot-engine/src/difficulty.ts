import type { Difficulty } from "@hoa/shared";

/**
 * Target: keep the game ~55–65% winnable.
 * New players start on medium. Winners get harder opponents, losers get easier ones.
 */
export function tierFromAccuracy(input: { games: number; correct: number }): Difficulty {
  const { games, correct } = input;
  if (games < 3) return "medium";
  const accuracy = correct / games;
  if (accuracy >= 0.68) return "hard";
  if (accuracy <= 0.4) return "easy";
  return "medium";
}

export function difficultyLabel(difficulty: Difficulty): string {
  return difficulty === "easy" ? "talkative" : difficulty === "medium" ? "ordinary" : "elusive";
}
