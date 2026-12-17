import type { LeaderboardEntry } from "@hoa/shared";

export function LeaderboardRow({
  entry,
  showWeekly,
}: {
  entry: LeaderboardEntry;
  showWeekly: boolean;
}) {
  return (
    <div className="grid grid-cols-[32px_1fr_auto] items-center gap-3 border-b border-line/60 px-4 py-3 text-xs last:border-0 hover:bg-surface-2/40 sm:grid-cols-[44px_1fr_80px_70px_60px_70px]">
      <span className="font-display text-sm font-bold tabular-nums text-faint">
        {String(entry.rank).padStart(2, "0")}
      </span>
      <div className="min-w-0">
        <div className="truncate text-[13px] font-medium text-ink">{entry.handle}</div>
        <div className="text-[10px] text-faint">
          {entry.country === "XX" ? "somewhere" : entry.country} · {entry.games}{" "}
          {entry.games === 1 ? "round" : "rounds"} ·{" "}
          {entry.wins}/{entry.games} correct
        </div>
      </div>
      <span className="text-right font-display text-sm font-bold tabular-nums text-ink">{entry.rating}</span>
      <span className="hidden text-right tabular-nums text-muted sm:block">
        {entry.games ? Math.round((entry.wins / entry.games) * 100) : 0}%
      </span>
      <span className={`hidden text-right tabular-nums sm:block ${entry.streak > 0 ? "text-ink" : "text-muted"}`}>
        {entry.streak}
      </span>
      <span className={`hidden text-right tabular-nums sm:block ${showWeekly ? "text-ink" : "text-muted"}`}>
        {entry.weeklyPoints}
      </span>
    </div>
  );
}
