import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import {
  hasVoted,
  isAbandonedFor,
  isHumanMatch,
  isParticipant,
  matchMessagesFor,
  matchReveal,
  partnerTyping,
} from "@/lib/store";
import { getStore } from "@/lib/store-runtime";

export const dynamic = "force-dynamic";

/** Public-safe snapshot of a round, used to resume after a refresh and to poll live human chats. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;
  const session = await getSession();
  const store = await getStore();
  const match = await store.getMatch(id);

  if (!match || !isParticipant(match, session.id)) {
    return NextResponse.json({ error: "match not found" }, { status: 404 });
  }

  const human = isHumanMatch(match);
  return NextResponse.json({
    matchId: match.id,
    startedAt: match.startedAt,
    endsAt: match.endsAt,
    durationMs: Math.max(0, match.endsAt - match.startedAt),
    abandoned: isAbandonedFor(match, session.id),
    voted: hasVoted(match, session.id),
    reveal: matchReveal(match, session.id),
    messages: matchMessagesFor(match, session.id),
    partnerTyping: human ? partnerTyping(match, session.id) : false,
    rating: session.rating,
    streak: session.streak,
  });
}
