import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Public-safe snapshot of a round, used to resume after a refresh. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;
  const session = await getSession();
  const match = store.getMatch(id);

  if (!match || match.sessionId !== session.id) {
    return NextResponse.json({ error: "match not found" }, { status: 404 });
  }

  return NextResponse.json({
    matchId: match.id,
    startedAt: match.startedAt,
    endsAt: match.endsAt,
    durationMs: Math.max(0, match.endsAt - match.startedAt),
    abandoned: match.abandoned ?? false,
    voted: match.voted,
    reveal: match.reveal ?? null,
    messages: match.messages.map((m) => ({ id: m.id, side: m.side, text: m.text, at: m.at })),
    rating: session.rating,
    streak: session.streak,
  });
}
