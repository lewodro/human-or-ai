interface LogoProps {
  className?: string;
  withDot?: boolean;
}

/**
 * humanorai. The "o" is a split circle: half human peach, half AI lavender.
 * The wordmark is deliberately lowercase and tight.
 */
export function BrandLogo({ className = "", withDot = true }: LogoProps) {
  return (
    <span
      className={`inline-flex select-none items-center font-display font-bold leading-none tracking-[-0.055em] ${className}`}
      role="img"
      aria-label="human or ai"
    >
      <span aria-hidden="true" className="flex items-center">
        <span>human</span>
        <span className="relative mx-[0.035em] inline-block h-[0.52em] w-[0.52em] shrink-0 overflow-hidden rounded-full border border-ink/25">
          <span className="absolute inset-y-0 left-0 w-1/2 bg-human" />
          <span className="absolute inset-y-0 right-0 w-1/2 bg-ai" />
        </span>
        <span>rai</span>
        {withDot && <span className="text-coral">.</span>}
      </span>
    </span>
  );
}

/** Compact favicon-sized mark: the split circle with two tiny eyes. */
export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} role="img" aria-label="human or ai">
      <circle cx="16" cy="16" r="15" fill="var(--paper)" stroke="var(--ink)" strokeWidth="2" />
      <path d="M16 2a14 14 0 0 0 0 28Z" fill="var(--human)" />
      <path d="M16 2a14 14 0 0 1 0 28Z" fill="var(--ai)" />
      <circle cx="11.5" cy="14" r="1.8" fill="var(--ink)" />
      <circle cx="20.5" cy="14" r="1.8" fill="var(--ink)" />
      <path d="M12 20c2.5 2 5.5 2 8 0" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
