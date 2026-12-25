import type { RevealPayload } from "@hoa/shared";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://humanorai-game.pages.dev";

export function buildShareText(reveal: Omit<RevealPayload, "shareText">): string {
  const verdict = reveal.correct ? "called it" : "got fooled";
  return [
    `Human or AI · 60s with a stranger`,
    `I guessed ${reveal.guess.toUpperCase()} at ${reveal.confidence}% confidence and ${verdict}.`,
    `${reveal.points >= 0 ? "+" : ""}${reveal.points} pts · rating ${reveal.ratingDelta >= 0 ? "+" : ""}${reveal.ratingDelta}`,
    `Can you tell? ${APP_URL}`,
  ].join("\n");
}
