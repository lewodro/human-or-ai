import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { hasVoted, isHumanMatch, isParticipant } from "@/lib/store";
import { getStore } from "@/lib/store-runtime";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;
  const session = await getSession();
  const store = await getStore();
  const match = await store.getMatch(id);

  if (!match || !isParticipant(match, session.id)) {
    return NextResponse.json({ error: "match not found" }, { status: 404 });
  }
  if (hasVoted(match, session.id)) {
    return NextResponse.json({ error: "already voted" }, { status: 409 });
  }
  const human = isHumanMatch(match);
  const abandoned = human ? (match.abandonedBy?.includes(session.id) ?? false) : Boolean(match.abandoned);
  if (abandoned) {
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

  // Scoring, Elo, streaks, reveals and vote logging happen atomically inside the store.
  const result = await store.castVote({ matchId: id, sessionId: session.id, guess, confidence });
  switch (result.status) {
    case "ok":
      return NextResponse.json(result.reveal);
    case "not_found":
      return NextResponse.json({ error: "match not found" }, { status: 404 });
    case "already_voted":
      return NextResponse.json({ error: "already voted" }, { status: 409 });
    case "abandoned":
      return NextResponse.json({ error: "match abandoned" }, { status: 409 });
  }
}
