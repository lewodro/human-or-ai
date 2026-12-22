import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { clientIp } from "@/lib/country";
import { allowed } from "@/lib/limits";
import { getSession } from "@/lib/session";
import type { MatchState, SessionState } from "@/lib/store";
import { getStore } from "@/lib/store-runtime";

export const dynamic = "force-dynamic";

function matchedPayload(match: MatchState, session: SessionState) {
  return {
    status: "matched" as const,
    matchId: match.id,
    startedAt: match.startedAt,
    endsAt: match.endsAt,
    durationMs: match.endsAt - match.startedAt,
    // Humans don't send a scripted opening line; the chat starts empty.
    opening: [],
    rating: session.rating,
    streak: session.streak,
  };
}

/**
 * Human matchmaking queue.
 *
 * POST { action: "join" }        → pairs with a waiting human, or returns a ticket to poll
 * POST { action: "leave", ticket} → withdraws a waiting ticket
 * GET  ?ticket=...                → poll for a pairing (or timeout so the client can fall back to a bot)
 */
export async function POST(request: Request): Promise<NextResponse> {
  const h = await headers();
  const ip = clientIp(h);
  if (!allowed(`queue:${ip}`, 60, 60_000)) {
    return NextResponse.json({ error: "slow down" }, { status: 429 });
  }
  const session = await getSession();
  const store = await getStore();

  let body: { action?: unknown; ticket?: unknown } = {};
  try {
    const raw = await request.text();
    if (raw) body = JSON.parse(raw) as { action?: unknown; ticket?: unknown };
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  if (body.action === "leave") {
    const ticket = typeof body.ticket === "string" ? body.ticket : "";
    const left = ticket ? await store.leaveQueue(ticket, session.id) : false;
    return NextResponse.json({ ok: true, left });
  }

  await store.abandonActiveMatches(session.id);
  const result = await store.joinQueue({ sessionId: session.id, country: session.country });
  if (result.status === "matched") {
    return NextResponse.json(matchedPayload(result.match, session));
  }
  return NextResponse.json({ status: "waiting", ticket: result.ticket, waitMs: result.waitMs });
}

export async function GET(request: Request): Promise<NextResponse> {
  const h = await headers();
  const ip = clientIp(h);
  const session = await getSession();
  if (!allowed(`qpoll:${ip}`, 400, 60_000)) {
    return NextResponse.json({ error: "slow down" }, { status: 429 });
  }
  const ticket = new URL(request.url).searchParams.get("ticket") ?? "";
  if (!ticket) return NextResponse.json({ status: "timeout" });

  const store = await getStore();
  const result = await store.pollQueue({ ticket, sessionId: session.id });
  if (result.status === "matched") return NextResponse.json(matchedPayload(result.match, session));
  if (result.status === "waiting") {
    return NextResponse.json({ status: "waiting", ticket: result.ticket, waitMs: result.waitMs });
  }
  return NextResponse.json({ status: "timeout" });
}
