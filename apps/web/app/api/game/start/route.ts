import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { ROUND_MS } from "@hoa/shared";
import { ConversationMemory, Rng, createPersona, personaProfileKey, tierFromAccuracy } from "@hoa/bot-engine";
import { getAiDailyTurnLimit, getEngine, getFreeEngine } from "@/lib/engine";
import { allowed } from "@/lib/limits";
import { clientIp } from "@/lib/country";
import { getSession } from "@/lib/session";
import { getStore } from "@/lib/store-runtime";

export const dynamic = "force-dynamic";

const DURATION_MS = ROUND_MS;

export async function POST(): Promise<NextResponse> {
  const h = await headers();
  const ip = clientIp(h);
  if (!allowed(`start:${ip}`, 20, 60_000)) {
    return NextResponse.json({ error: "slow down" }, { status: 429 });
  }

  const store = await getStore();
  const session = await getSession();
  await store.abandonActiveMatches(session.id);

  const difficulty = tierFromAccuracy({
    games: session.recent.length,
    correct: session.recent.filter(Boolean).length,
  });
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const persona = createPersona({ seed, difficulty });
  const memory = new ConversationMemory(persona.facts);

  // Generate the opening before the clock starts, so model latency never eats round time.
  // Paid-model calls are capped per UTC day in the Durable Object; past the cap we fall
  // back to the free Workers AI binding (or scripted replies) so spend cannot run away.
  const limit = await getAiDailyTurnLimit();
  const usePaid = await store.takeAiTurn(limit);
  if (!usePaid) console.warn(JSON.stringify({ event: "ai_budget_exhausted", limit }));
  const opening = await (usePaid ? await getEngine() : await getFreeEngine()).opening({
    persona,
    difficulty,
    rng: new Rng(seed),
    memory,
  });
  const startedAt = Date.now();
  const endsAt = startedAt + DURATION_MS;

  const match = await store.createMatch({
    sessionId: session.id,
    persona,
    partnerKind: "bot",
    difficulty,
    country: session.country,
    startedAt,
    endsAt,
    memory,
  });

  for (const message of opening.messages) {
    await store.addMessage(match.id, {
      side: "partner",
      text: message.text,
      meta: {
        latencyMs: message.latency.totalMs,
        words: message.text.split(/\s+/).filter(Boolean).length,
        provider: opening.provider,
      },
    });
  }
  // The opening line was appended to the conversation memory above.
  await store.updateMatchProgress(match.id, { memory });
  console.log(
    JSON.stringify({
      event: "bot_opening",
      matchId: match.id,
      provider: opening.provider,
      situation: persona.situation ?? null,
    }),
  );

  await store.recordEvent("game_started", {
    matchId: match.id,
    personaKey: personaProfileKey(persona),
    payload: { difficulty, archetype: persona.archetype },
  });

  return NextResponse.json({
    matchId: match.id,
    startedAt,
    endsAt,
    durationMs: DURATION_MS,
    opening: opening.messages,
    rating: session.rating,
    streak: session.streak,
  });
}
