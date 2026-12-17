import { describe, expect, it } from "vitest";
import type { RevealPayload } from "@hoa/shared";
import { buildShareText } from "../lib/share";

const base: Omit<RevealPayload, "shareText"> = {
  matchId: "m_test",
  truth: "bot",
  tells: [],
  guess: "ai",
  confidence: 90,
  correct: true,
  points: 90,
  streak: 1,
  streakMultiplier: 1,
  ratingBefore: 1000,
  ratingAfter: 1015,
  ratingDelta: 15,
};

describe("buildShareText", () => {
  it("describes a correct guess with confidence and points", () => {
    const text = buildShareText(base);
    expect(text).toContain("I guessed AI at 90% confidence and called it.");
    expect(text).toContain("+90 pts · rating +15");
    expect(text).toContain("Can you tell?");
  });

  it("describes a wrong guess without inventing detail", () => {
    const text = buildShareText({ ...base, guess: "human", correct: false, points: -45, ratingDelta: -12 });
    expect(text).toContain("I guessed HUMAN at 90% confidence and got fooled.");
    expect(text).toContain("-45 pts · rating -12");
  });

  it("never includes the transcript or persona", () => {
    const text = buildShareText({
      ...base,
      persona: {
        archetype: "guarded",
        age: 33,
        country: "BR",
        job: "barista",
        difficulty: "medium",
        mood: "tired",
      },
    });
    expect(text).not.toMatch(/barista|guarded|33|transcript/i);
  });
});
