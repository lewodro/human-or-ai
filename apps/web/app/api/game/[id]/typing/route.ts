import { NextResponse } from "next/server";
import { allowed } from "@/lib/limits";
import { getSession } from "@/lib/session";
import { hasVoted, isAbandonedFor, isHumanMatch, isParticipant } from "@/lib/store";
import { getStore } from "@/lib/store-runtime";

export const dynamic = "force-dynamic";

/** Signals "still typing" to the other human in a live match. */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;
  const session = await getSession();
  const store = await getStore();
  const match = await store.getMatch(id);
  if (!match || !isHumanMatch(match) || !isParticipant(match, session.id)) {
    return NextResponse.json({ error: "match not found" }, { status: 404 });
  }
  if (hasVoted(match, session.id) || isAbandonedFor(match, session.id) || Date.now() >= match.endsAt) {
    return NextResponse.json({ ok: false }, { status: 409 });
  }
  if (!allowed(`typing:${session.id}`, 180, 60_000)) {
    return NextResponse.json({ ok: false });
  }
  await store.setTyping(id, session.id, Date.now() + 3_200);
  return NextResponse.json({ ok: true });
}
