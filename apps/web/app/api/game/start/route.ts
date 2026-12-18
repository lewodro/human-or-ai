import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { ROUND_MS } from "@hoa/shared";
import { ConversationMemory, Rng, createPersona, personaProfileKey, tierFromAccuracy } from "@hoa/bot-engine";
import { getEngine } from "@/lib/engine";
import { allowed } from "@/lib/limits";
import { clientIp } from "@/lib/country";
import { getSession } from "@/lib/session";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

const DURATION_MS = ROUND_MS;

export async function POST(): Promise<NextResponse> {
  const h = await headers();
  const ip = clientIp(h);
  if (!allowed(`start:${ip}`, 20, 60_000)) {
    return NextResponse.json({ error: "slow down" }, { status: 429 });
  }

  const session = await getSession();
  store.abandonActiveMatches(session.id);

  const difficulty = tierFromAccuracy({
    games: session.recent.length,
    correct: session.recent.filter(Boolean).length,
  });
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const persona = createPersona({ seed, difficulty });
  const startedAt = Date.now();
  const endsAt = startedAt + DURATION_MS;
  const memory = new ConversationMemory(persona.facts);

  const match = store.createMatch({
    sessionId: session.id,
    persona,
    partnerKind: "bot",
    difficulty,
    country: session.country,
    startedAt,
    endsAt,
    memory,
  });

  const opening = await getEngine().opening({
    persona,
    difficulty,
    rng: new Rng(seed),
    memory,
  });

  for (const message of opening.messages) {
    store.addMessage(match.id, {
      side: "partner",
      text: message.text,
      meta: {
        latencyMs: message.latency.totalMs,
        words: message.text.split(/\s+/).filter(Boolean).length,
        provider: "scripted",
      },
    });
  }

  store.recordEvent("game_started", {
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
