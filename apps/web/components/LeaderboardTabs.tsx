"use client";

import { useEffect, useState } from "react";
import type { LeaderboardEntry, LeaderboardScope } from "@hoa/shared";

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
  { id: "global", label: "global" },
  { id: "weekly", label: "weekly" },
  { id: "country", label: "my country" },
];

export function LeaderboardTabs() {
  const [scope, setScope] = useState<LeaderboardScope>("global");
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    fetch(`/api/leaderboard?scope=${scope}`)
      .then(async (res) => {
        const json = (await res.json()) as ApiResponse & { error?: string };
        if (!res.ok) throw new Error(json.error ?? "failed to load");
        if (alive) setData(json);
      })
      .catch((err: unknown) => {
        if (alive) setError(err instanceof Error ? err.message : "failed to load");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [scope]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="panel p-4">
          <div className="label">you</div>
          <div className="mt-1 truncate text-sm text-fg">{data?.you.handle ?? "…"}</div>
        </div>
        <Stat label="rating" value={data?.you.rating ?? "…"} />
        <Stat label="streak" value={data?.you.streak ?? "…"} />
        <Stat label="record" value={data ? `${data.you.wins}–${data.you.games - data.you.wins}` : "…"} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setScope(tab.id)}
            className={`rounded-md border px-3 py-1.5 text-xs transition ${
              scope === tab.id
                ? "border-neon/40 bg-neon/10 text-neon"
                : "border-line text-muted hover:border-muted hover:text-fg"
            }`}
          >
            {tab.id === "country" && data?.country ? `${tab.label} · ${data.country}` : tab.label}
          </button>
        ))}
        <span className="ml-auto text-[10px] text-muted">top 25 · elo rating</span>
      </div>

      <div className="panel overflow-hidden">
        <div className="grid grid-cols-[40px_1fr_70px_70px_60px] gap-2 border-b border-line px-4 py-2 text-[10px] uppercase tracking-[0.14em] text-muted sm:grid-cols-[48px_1fr_90px_80px_80px_80px]">
          <span>#</span>
          <span>player</span>
          <span className="text-right">rating</span>
          <span className="text-right">w/g</span>
          <span className="text-right">strk</span>
          <span className="hidden text-right sm:block">weekly</span>
        </div>

        {loading && (
          <div className="space-y-2 p-4">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-8 animate-pulse rounded bg-line/50" />
            ))}
          </div>
        )}

        {!loading && error && <div className="p-4 text-xs text-danger">{error}</div>}

        {!loading && !error && data && data.entries.length === 0 && (
          <div className="p-8 text-center text-xs text-muted">
            no ranked players here yet. finish a round and you&apos;ll be first.
          </div>
        )}

        {!loading &&
          !error &&
          data?.entries.map((entry) => (
            <div
              key={`${entry.rank}-${entry.handle}`}
              className={`grid grid-cols-[40px_1fr_70px_70px_60px] items-center gap-2 border-b border-line/50 px-4 py-2.5 text-xs last:border-0 sm:grid-cols-[48px_1fr_90px_80px_80px_80px] ${
                entry.handle === data.you.handle ? "bg-neon/5" : "hover:bg-white/[0.02]"
              }`}
            >
              <span className={`tabular-nums ${entry.rank <= 3 ? "text-amber" : "text-muted"}`}>
                {String(entry.rank).padStart(2, "0")}
              </span>
              <span className="min-w-0 truncate">
                <span className="text-fg">{entry.handle}</span>{" "}
                <span className="text-[10px] text-muted">{entry.country !== "XX" ? entry.country : ""}</span>
              </span>
              <span className="text-right tabular-nums text-fg">{entry.rating}</span>
              <span className="text-right tabular-nums text-muted">
                {entry.wins}/{entry.games}
              </span>
              <span className={`text-right tabular-nums ${entry.streak > 0 ? "text-amber" : "text-muted"}`}>
                {entry.streak}
              </span>
              <span className="hidden text-right tabular-nums text-muted sm:block">{entry.weeklyPoints}</span>
            </div>
          ))}
      </div>

      <p className="text-[10px] leading-relaxed text-muted">
        Anonymous sessions expire with your cookie. Ratings update after each vote; weekly points reset every Monday
        (UTC) in production. Demo entries are seeded in local dev only.
      </p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="panel p-4">
      <div className="label">{label}</div>
      <div className="mt-1 text-sm tabular-nums text-fg">{value}</div>
    </div>
  );
}
