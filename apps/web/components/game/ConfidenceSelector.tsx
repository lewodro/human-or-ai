export function ConfidenceSelector({
  confidence,
  onChange,
}: {
  confidence: number;
  onChange: (value: number) => void;
}) {
  const descriptor =
    confidence < 55
      ? "Pure guess."
      : confidence < 70
        ? "Slight suspicion."
        : confidence < 85
          ? "Pretty sure."
          : confidence < 96
            ? "Almost certain."
            : "Absolutely certain.";

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <label htmlFor="confidence" className="text-sm font-semibold">
          How sure are you?
        </label>
        <span className="font-display text-2xl font-bold tabular-nums">{confidence}%</span>
      </div>
      <input
        id="confidence"
        type="range"
        min={50}
        max={100}
        step={1}
        value={confidence}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-3 w-full"
        style={{ "--fill": `${((confidence - 50) / 50) * 100}%` } as React.CSSProperties}
        aria-valuetext={`${confidence}% – ${descriptor}`}
      />
      <div className="mt-1.5 flex justify-between text-[10px] text-faint">
        <span>50 · pure guess</span>
        <span>100 · certain</span>
      </div>
      <p className="mt-3 text-center text-xs font-medium text-muted" aria-live="polite">
        {descriptor}
      </p>
    </div>
  );
}
