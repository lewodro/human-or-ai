import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { Rng, personaProfileKey } from "@hoa/bot-engine";
import { getAiDailyTurnLimit, getEngine, getFreeEngine } from "@/lib/engine";
import { allowed, chargeTokens, estimateTokens } from "@/lib/limits";
import { clientIp } from "@/lib/country";
import { checkMessage, stripLinks } from "@/lib/safety";
import { getSession } from "@/lib/session";
import { hasVoted, isAbandonedFor, isHumanMatch, isParticipant } from "@/lib/store";
import { getStore } from "@/lib/store-runtime";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;
  const h = await headers();
  const ip = clientIp(h);
  const session = await getSession();
  const store = await getStore();
  const match = await store.getMatch(id);

  if (!match || !isParticipant(match, session.id)) {
    return NextResponse.json({ error: "match not found" }, { status: 404 });
  }
  if (hasVoted(match, session.id) || isAbandonedFor(match, session.id) || Date.now() >= match.endsAt) {
    return NextResponse.json({ error: "time_up" }, { status: 409 });
  }
  const human = isHumanMatch(match);
  if (!human && !match.persona) {
    return NextResponse.json({ error: "match unavailable" }, { status: 409 });
  }

  let body: { text?: unknown; clientId?: unknown };
  try {
    body = (await request.json()) as { text?: unknown; clientId?: unknown };
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const clientId = typeof body.clientId === "string" ? body.clientId.slice(0, 80) : undefined;
  if (clientId) {
    if (human) {
      if (match.messages.some((m) => m.clientId === clientId && m.senderId === session.id)) {
        return NextResponse.json({
          messages: [],
          timeLeftMs: Math.max(0, match.endsAt - Date.now()),
          duplicate: true,
        });
      }
    } else {
      const cached = match.turnCache?.[clientId];
      if (cached) {
        return NextResponse.json({
          messages: cached,
          timeLeftMs: Math.max(0, match.endsAt - Date.now()),
          duplicate: true,
        });
      }
    }
  }

  if (!allowed(`msg:${ip}`, 30, 60_000)) {
    return NextResponse.json({ error: "slow down" }, { status: 429 });
  }

  const checked = checkMessage(typeof body.text === "string" ? body.text : "");
  if (!checked.ok) {
    return NextResponse.json({ error: checked.reason }, { status: 422 });
  }
  if (!human && !chargeTokens(ip, estimateTokens(checked.text))) {
    return NextResponse.json({ error: "daily bot budget reached, try later" }, { status: 429 });
  }

  const text = stripLinks(checked.text);

  // ── Human partner: just publish the message to the shared log. ──────────────
  if (human) {
    const now = Date.now();
    const previousOther = [...match.messages].reverse().find((m) => m.senderId && m.senderId !== session.id);
    await store.addMessage(id, {
      side: "player",
      text,
      senderId: session.id,
      clientId,
      at: now,
      meta: {
        words: text.split(/\s+/).filter(Boolean).length,
        latencyMs: previousOther ? Math.min(60_000, Math.max(0, now - previousOther.at)) : undefined,
      },
    });
    return NextResponse.json({
      messages: [],
      timeLeftMs: Math.max(0, match.endsAt - now),
    });
  }

  // ── AI partner ──────────────────────────────────────────────────────────────
  if (!match.persona) {
    return NextResponse.json({ error: "match unavailable" }, { status: 409 });
  }
  const playerMessageAt = match.messages.length;
  await store.addMessage(id, { side: "player", text });

  const rng = new Rng(match.seed + (playerMessageAt + 1) * 7919);
  // Global daily cap on paid AI calls (persisted in the Durable Object). Once reached,
  // the free Workers AI binding (or scripted fallback) answers so spend stays bounded.
  const aiLimit = await getAiDailyTurnLimit();
  const usePaid = await store.takeAiTurn(aiLimit);
  if (!usePaid) console.warn(JSON.stringify({ event: "ai_budget_exhausted", limit: aiLimit }));
  const turn = await (usePaid ? await getEngine() : await getFreeEngine()).respond({
    persona: match.persona,
    memory: match.memory,
    playerText: text,
    difficulty: match.difficulty,
    rng,
  });

  for (const [index, message] of turn.messages.entries()) {
    await store.addMessage(id, {
      side: "partner",
      text: message.text,
      meta: {
        latencyMs: message.latency.totalMs,
        words: message.text.split(/\s+/).filter(Boolean).length,
        typos: index === 0 ? turn.stats.typos : 0,
        emoji: index === 0 ? turn.stats.emoji : 0,
        split: index === 0 ? turn.messages.length > 1 : false,
        provider: turn.provider,
      },
    });
  }

  await store.updateMatchProgress(id, {
    memory: match.memory,
    ...(clientId ? { turnCache: { clientId, messages: turn.messages } } : {}),
    ...(turn.adversarial.length ? { adversarial: turn.adversarial.map((hit) => hit.category) } : {}),
  });

  console.log(
    JSON.stringify({
      event: "bot_turn",
      matchId: id,
      provider: turn.provider,
      adversarial: turn.adversarial.map((hit) => hit.category),
    }),
  );

  const personaKey = personaProfileKey(match.persona);
  for (const hit of turn.adversarial) {
    await store.recordEvent(`adversarial:${hit.category}`, {
      matchId: id,
      personaKey,
      payload: { matched: hit.matched.slice(0, 80) },
    });
  }

  return NextResponse.json({
    messages: turn.messages,
    timeLeftMs: Math.max(0, match.endsAt - Date.now()),
  });
}
