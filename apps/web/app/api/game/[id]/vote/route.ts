import { NextResponse } from "next/server";
import type { RevealPayload } from "@hoa/shared";
import { eloDeltas, scoreVote } from "@hoa/shared";
import { deriveTells, personaProfileKey } from "@hoa/bot-engine";
import { buildShareText } from "@/lib/share";
import { getSession } from "@/lib/session";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;
  const session = await getSession();
  const match = store.getMatch(id);

  if (!match || match.sessionId !== session.id) {
    return NextResponse.json({ error: "match not found" }, { status: 404 });
  }
  if (match.voted) {
    return NextResponse.json({ error: "already voted" }, { status: 409 });
  }
  if (match.abandoned) {
    return NextResponse.json({ error: "match abandoned" }, { status: 409 });
  }

  let body: { guess?: unknown; confidence?: unknown };
  try {
    body = (await request.json()) as { guess?: unknown; confidence?: unknown };
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const guess = body.guess;
  if (guess !== "human" && guess !== "ai") {
    return NextResponse.json({ error: "guess must be human or ai" }, { status: 422 });
  }
  const confidence = Math.round(Number(body.confidence));
  if (!Number.isFinite(confidence) || confidence < 50 || confidence > 100) {
    return NextResponse.json({ error: "confidence must be 50–100" }, { status: 422 });
  }

  const truth = match.partnerKind;
  const truthGuess = truth === "bot" ? "ai" : "human";
  const correct = guess === truthGuess;
  const streakBefore = session.streak;
  const { points, multiplier } = scoreVote({ correct, confidence, streak: streakBefore });

  let ratingDelta = 0;
  const personaKey = match.persona ? personaProfileKey(match.persona) : undefined;
  if (match.persona && personaKey) {
    const bot = store.getPersonaRating(personaKey);
    const elo = eloDeltas({
      playerRating: session.rating,
      opponentRating: bot.rating,
      playerWon: correct,
    });
    ratingDelta = elo.player;
    store.updatePersonaRating(personaKey, elo.opponent, !correct);
  }

  const detectionMs = Date.now() - match.startedAt;

  // Anti-cheat: a high-confidence vote within 1.5s of starting (twice) is not a human read.
  if (detectionMs < 1500 && confidence >= 90) session.fastVotes += 1;
  if (session.fastVotes >= 2) session.shadowBanned = true;

  const ratingBefore = session.rating;
  session.rating += ratingDelta;
  session.games += 1;
  if (correct) session.wins += 1;
  session.streak = correct ? session.streak + 1 : 0;
  if (!session.shadowBanned) session.weeklyPoints += Math.max(0, points);
  session.recent = [...session.recent, correct].slice(-10);
  session.lastGameAt = Date.now();

  const tells = deriveTells({
    truth,
    difficulty: match.difficulty,
    adversarialCategories: match.adversarial,
    partnerMessages: match.messages
      .filter((m) => m.side === "partner")
      .map((m) => ({ text: m.text, meta: m.meta })),
  });

  const base: Omit<RevealPayload, "shareText"> = {
    matchId: match.id,
    truth,
    persona: match.persona
      ? {
          archetype: match.persona.archetype,
          age: match.persona.age,
          country: match.persona.country,
          job: match.persona.job,
          difficulty: match.persona.difficulty,
          mood: match.persona.mood,
        }
      : undefined,
    tells,
    guess,
    confidence,
    correct,
    points,
    streak: session.streak,
    streakMultiplier: multiplier,
    ratingBefore,
    ratingAfter: session.rating,
    ratingDelta,
    accuracy: session.games > 0 ? session.wins / session.games : 0,
  };
  const reveal: RevealPayload = { ...base, shareText: buildShareText(base) };

  match.voted = true;
  match.votedAt = Date.now();
  match.reveal = reveal;

  store.recordVote({
    matchId: match.id,
    sessionId: session.id,
    guess,
    confidence,
    truth,
    correct,
    points,
    ratingDelta,
    personaKey,
    archetype: match.persona?.archetype,
    difficulty: match.difficulty,
    detectionMs,
    tells,
    country: session.country,
    at: Date.now(),
  });

  store.recordEvent("vote_cast", {
    matchId: match.id,
    personaKey,
    payload: { guess, confidence, correct, points, detectionMs, difficulty: match.difficulty },
  });

  return NextResponse.json(reveal);
}
