import type { Difficulty, LatencyPlan, Persona, TypingSegment } from "@hoa/shared";
import { Rng } from "./rng";

export interface LatencyInput {
  persona: Persona;
  replyText: string;
  incomingText: string;
  difficulty: Difficulty;
  rng: Rng;
  /** second message of a double-text starts faster */
  continuation?: boolean;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/**
 * delay = reading time + thinking time + (chars / WPM), with persona-level jitter
 * and realistic typing start/stop segments.
 */
export function planLatency(input: LatencyInput): LatencyPlan {
  const { persona, replyText, incomingText, difficulty, rng } = input;
  const chars = replyText.length;
  const incomingWords = incomingText.split(/\s+/).filter(Boolean).length;

  const readingMs = clamp(incomingWords * rng.int(120, 260), 180, 2600);
  const thinkingFloor = persona.style.effort === "low" ? 120 : 300;
  const thinkingMs = rng.int(thinkingFloor, persona.style.effort === "high" ? 2200 : 1400);

  // WPM → chars/ms (5 chars ≈ one word)
  const rawTypingMs = (chars / (persona.wpm * 5)) * 60_000;
  let typingMs = clamp(rawTypingMs, 700, 7000) * (0.85 + rng.float() * 0.3);

  let beforeMs = readingMs + thinkingMs;
  if (input.continuation) beforeMs = Math.round(beforeMs * 0.35);

  if (difficulty === "easy") {
    beforeMs = rng.int(250, 900);
    typingMs *= 0.55;
  } else if (difficulty === "medium") {
    beforeMs = Math.round(beforeMs * 0.8);
    typingMs *= 0.85;
  }

  // occasional distraction: long pause before typing
  if (difficulty === "hard" && rng.chance(0.1)) {
    beforeMs += rng.int(1500, 4000);
  }

  const segments: TypingSegment[] = [];
  const pauseChance = difficulty === "easy" ? 0 : difficulty === "medium" ? 0.3 : 0.55;

  if (rng.chance(pauseChance) && typingMs > 1600) {
    const first = typingMs * (0.3 + rng.float() * 0.35);
    const pause = rng.int(280, 1300);
    segments.push({ typing: true, durationMs: Math.round(first) });
    segments.push({ typing: false, durationMs: pause });
    segments.push({ typing: true, durationMs: Math.round(typingMs - first) });
  } else {
    segments.push({ typing: true, durationMs: Math.round(typingMs) });
  }

  // sometimes they type, delete, retype
  if (difficulty !== "easy" && rng.chance(0.12) && segments.length === 1) {
    const total = segments[0].durationMs;
    segments.splice(
      0,
      1,
      { typing: true, durationMs: Math.round(total * 0.55) },
      { typing: false, durationMs: rng.int(200, 700) },
      { typing: true, durationMs: Math.round(total * 0.45) },
    );
  }

  const totalMs = beforeMs + segments.reduce((sum, s) => sum + s.durationMs, 0);
  return { beforeMs: Math.round(beforeMs), segments, totalMs: Math.round(totalMs) };
}

export function planOpeningLatency(persona: Persona, text: string, difficulty: Difficulty, rng: Rng): LatencyPlan {
  return planLatency({
    persona,
    replyText: text,
    incomingText: "hey",
    difficulty,
    rng,
  });
}
