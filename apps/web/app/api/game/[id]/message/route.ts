import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { Rng, personaProfileKey } from "@hoa/bot-engine";
import { getEngine } from "@/lib/engine";
import { allowed, chargeTokens, estimateTokens } from "@/lib/limits";
import { clientIp } from "@/lib/country";
import { checkMessage, stripLinks } from "@/lib/safety";
import { getSession } from "@/lib/session";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;
  const h = await headers();
  const ip = clientIp(h);
  const session = await getSession();
  const match = store.getMatch(id);

  if (!match || match.sessionId !== session.id) {
    return NextResponse.json({ error: "match not found" }, { status: 404 });
  }
  if (match.voted || match.abandoned || Date.now() >= match.endsAt) {
    return NextResponse.json({ error: "time_up" }, { status: 409 });
  }
  if (!match.persona) {
    return NextResponse.json({ error: "human matches are handled by the websocket relay" }, { status: 409 });
  }

  let body: { text?: unknown; clientId?: unknown };
  try {
    body = (await request.json()) as { text?: unknown; clientId?: unknown };
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const clientId = typeof body.clientId === "string" ? body.clientId.slice(0, 80) : undefined;
  if (clientId) {
    const cached = match.turnCache?.get(clientId);
    if (cached) {
      return NextResponse.json({
        messages: cached,
        timeLeftMs: Math.max(0, match.endsAt - Date.now()),
        duplicate: true,
      });
    }
  }

  if (!allowed(`msg:${ip}`, 30, 60_000)) {
    return NextResponse.json({ error: "slow down" }, { status: 429 });
  }

  const checked = checkMessage(typeof body.text === "string" ? body.text : "");
  if (!checked.ok) {
    return NextResponse.json({ error: checked.reason }, { status: 422 });
  }
  if (!chargeTokens(ip, estimateTokens(checked.text))) {
    return NextResponse.json({ error: "daily bot budget reached, try later" }, { status: 429 });
  }

  const text = stripLinks(checked.text);
  store.addMessage(id, { side: "player", text });

  const rng = new Rng(match.seed + match.messages.length * 7919);
  const turn = await getEngine().respond({
    persona: match.persona,
    memory: match.memory,
    playerText: text,
    difficulty: match.difficulty,
    rng,
  });

  turn.messages.forEach((message, index) => {
    store.addMessage(id, {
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
  });

  if (clientId) {
    match.turnCache ??= new Map();
    match.turnCache.set(clientId, turn.messages);
  }

  const personaKey = personaProfileKey(match.persona);
  for (const hit of turn.adversarial) {
    if (!match.adversarial.includes(hit.category)) match.adversarial.push(hit.category);
    store.recordEvent(`adversarial:${hit.category}`, {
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
