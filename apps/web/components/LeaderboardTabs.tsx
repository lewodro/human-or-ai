"use client";

import { useEffect, useState } from "react";
import type { LeaderboardEntry, LeaderboardScope } from "@hoa/shared";
import { countryLabel } from "@/lib/country";
import { cn } from "@/lib/cn";
import { EmptyState, ErrorState, LoadingRows } from "@/components/ui/States";
import { LeaderboardRow } from "./leaderboard/LeaderboardRow";

interface ApiResponse {
  scope: LeaderboardScope;
  country: string;
  entries: LeaderboardEntry[];
  you: {
    handle: string;
    rating: number;
    streak: number;
    games: number;
    wins: number;
    weeklyPoints: number;
  };
}

const TABS: { id: LeaderboardScope; label: string }[] = [
  { id: "global", label: "All time" },
  { id: "weekly", label: "This week" },
  { id: "country", label: "My country" },
];

export function LeaderboardTabs() {
  const [scope, setScope] = useState<LeaderboardScope>("global");
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    fetch(`/api/leaderboard?scope=${scope}`)
      .then(async (res) => {
        const json = (await res.json()) as ApiResponse & { error?: string };
        if (!res.ok) throw new Error(json.error ?? "Failed to load the leaderboard");
        if (alive) setData(json);
      })
      .catch((err: unknown) => {
        if (alive) setError(err instanceof Error ? err.message : "Failed to load the leaderboard");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [scope, reloadKey]);

  const entries = data?.entries ?? [];
  const podium = entries.slice(0, 3);
  const rest = entries.slice(3);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-line bg-surface p-1" role="tablist" aria-label="Leaderboard scope">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={scope === tab.id}
              onClick={() => setScope(tab.id)}
              className={cn(
                "tap rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:px-4",
                scope === tab.id ? "bg-ink text-paper" : "text-muted hover:text-ink",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <span className="text-[10px] uppercase tracking-[0.16em] text-faint">
          {scope === "weekly" ? "points this week" : "elo rating"} · top 25
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-[1.25rem] border border-ink/15 bg-lime/40 p-4 sm:col-span-1">
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink/60">You</div>
          <div className="mt-1 truncate font-display text-lg font-bold">{data?.you.handle ?? "…"}</div>
          <div className="text-[10px] text-ink/60">
            {data ? `${data.you.wins}/${data.you.games} correct` : "loading"}
          </div>
        </div>
        <Stat label="Rating" value={data?.you.rating ?? "…"} />
        <Stat label="Streak" value={data?.you.streak ?? "…"} />
        <Stat label="This week" value={data?.you.weeklyPoints ?? "…"} />
      </div>

      {loading && (
        <div className="rounded-[1.5rem] border border-line bg-surface">
          <LoadingRows rows={6} />
        </div>
      )}

      {!loading && error && (
        <ErrorState body={error} onRetry={() => setReloadKey((k) => k + 1)} />
      )}

      {!loading && !error && entries.length === 0 && (
        <EmptyState
          title="Nobody's ranked here yet."
          body={
            scope === "country"
              ? `No completed rounds from ${countryLabel(data?.country ?? "XX")} yet. Play one and you're first.`
              : "Finish a round and this board starts filling up. No fake players, no inflated numbers."
          }
          action={
            <a href="/play" className="text-xs font-semibold text-ink underline underline-offset-4">
              Play a round →
            </a>
          }
        />
      )}

      {!loading && !error && podium.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          {podium.map((entry) => (
            <Podium key={`${entry.rank}-${entry.handle}`} entry={entry} />
          ))}
        </div>
      )}

      {!loading && !error && rest.length > 0 && (
        <div className="overflow-hidden rounded-[1.5rem] border border-line bg-surface">
          <div className="grid grid-cols-[32px_1fr_auto] gap-3 border-b border-line px-4 py-2 text-[9px] font-semibold uppercase tracking-[0.16em] text-faint sm:grid-cols-[44px_1fr_80px_70px_60px_70px]">
            <span>#</span>
            <span>Player</span>
            <span className="text-right">Elo</span>
            <span className="hidden text-right sm:block">Acc.</span>
            <span className="hidden text-right sm:block">Streak</span>
            <span className="hidden text-right sm:block">Week</span>
          </div>
          {rest.map((entry) => (
            <LeaderboardRow key={`${entry.rank}-${entry.handle}`} entry={entry} showWeekly={scope === "weekly"} />
          ))}
        </div>
      )}

      <p className="text-[10px] leading-relaxed text-faint">
        No account needed — your anonymous session lives in a cookie. Elo updates after every guess, and weekly points
        reset on Monday (UTC).
      </p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-[1.25rem] border border-line bg-surface p-4">
      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">{label}</div>
      <div className="mt-1 font-display text-lg font-bold tabular-nums">{value}</div>
    </div>
  );
}

function Podium({ entry }: { entry: LeaderboardEntry }) {
  const first = entry.rank === 1;
  return (
    <div
      className={cn(
        "rounded-[1.5rem] border p-5",
        first ? "border-ink/15 bg-lime/40" : "border-line bg-surface",
      )}
    >
      <div className="flex items-center justify-between">
        <span className="font-display text-xs font-bold text-muted">#{entry.rank}</span>
        {first && (
          <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-ink/60">top of the pile</span>
        )}
      </div>
      <div className="mt-6 truncate font-display text-xl font-bold">{entry.handle}</div>
      <div className="text-[10px] text-muted">
        {entry.country === "XX" ? "somewhere" : entry.country} · {entry.games}{" "}
        {entry.games === 1 ? "round" : "rounds"}
      </div>
      <div className="mt-3 flex items-baseline gap-1.5">
        <span className="font-display text-3xl font-bold tabular-nums">{entry.rating}</span>
        <span className="text-[10px] text-muted">elo</span>
      </div>
    </div>
  );
}
