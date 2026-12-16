import { NextResponse } from "next/server";
import type { LeaderboardScope } from "@hoa/shared";
import { getSession } from "@/lib/session";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

const SCOPES: LeaderboardScope[] = ["global", "weekly", "country"];

export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const raw = url.searchParams.get("scope") ?? "global";
  const scope = SCOPES.includes(raw as LeaderboardScope) ? (raw as LeaderboardScope) : "global";
  const session = await getSession();

  return NextResponse.json({
    scope,
    country: session.country,
    entries: store.leaderboard(scope, session.country),
    you: {
      handle: session.handle,
      rating: session.rating,
      streak: session.streak,
      games: session.games,
      wins: session.wins,
      weeklyPoints: session.weeklyPoints,
    },
    updatedAt: Date.now(),
  });
}
