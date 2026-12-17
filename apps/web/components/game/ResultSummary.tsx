import type { RevealPayload } from "@hoa/shared";

function Row({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line/70 py-1.5 last:border-0">
      <span className="text-[11px] text-muted">{label}</span>
      <span className={`text-[12px] tabular-nums ${accent ?? "text-ink"}`}>{value}</span>
    </div>
  );
}

export function ResultSummary({ reveal }: { reveal: RevealPayload }) {
  const accuracy = reveal.accuracy === undefined ? null : Math.round(reveal.accuracy * 100);
  return (
    <div className="rounded-[1.5rem] border border-line bg-surface p-5">
      <div className="flex items-baseline justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">Round score</span>
        <span className={`font-display text-2xl font-bold tabular-nums ${reveal.points >= 0 ? "text-ink" : "text-coral"}`}>
          {reveal.points >= 0 ? "+" : ""}
          {reveal.points}
        </span>
      </div>
      <div className="mt-3">
        <Row label="confidence" value={`${reveal.confidence}%`} />
        <Row label="streak" value={`${reveal.streak} · ×${reveal.streakMultiplier.toFixed(1)}`} />
        <Row
          label="rating"
          value={`${reveal.ratingBefore} → ${reveal.ratingAfter} (${reveal.ratingDelta >= 0 ? "+" : ""}${reveal.ratingDelta})`}
          accent={reveal.ratingDelta >= 0 ? "text-ink" : "text-coral"}
        />
        {accuracy !== null && <Row label="your accuracy" value={`${accuracy}%`} />}
      </div>
    </div>
  );
}
