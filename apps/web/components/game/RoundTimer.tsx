import { ROUND_MS } from "@hoa/shared";

export function RoundTimer({ remainingMs, totalMs = ROUND_MS }: { remainingMs: number; totalMs?: number }) {
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const mm = Math.floor(seconds / 60);
  const ss = String(seconds % 60).padStart(2, "0");
  const fraction = Math.max(0, Math.min(1, remainingMs / totalMs));
  const urgent = remainingMs <= 10_000;
  const color = urgent ? "var(--coral)" : "var(--ink)";

  return (
    <div
      className={`flex items-center gap-1.5 ${urgent ? "timer-urgent" : ""}`}
      role="timer"
      aria-live="off"
      aria-label={`Time remaining: ${mm} minutes ${ss} seconds`}
    >
      <span
        className="relative grid h-7 w-7 place-items-center rounded-full"
        style={{
          background: `conic-gradient(${color} ${fraction * 360}deg, color-mix(in srgb, var(--ink) 12%, transparent) 0)`,
        }}
        aria-hidden="true"
      >
        <span className="absolute inset-[3px] rounded-full bg-surface" />
      </span>
      <span className={`text-[11px] tabular-nums ${urgent ? "font-semibold text-coral" : "text-muted"}`}>
        {mm}:{ss}
      </span>
    </div>
  );
}
