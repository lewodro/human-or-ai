export type CharacterMood = "idle" | "curious" | "happy" | "suspicious" | "surprised" | "sad";

interface CharacterProps {
  mood?: CharacterMood;
  className?: string;
  animated?: boolean;
  title?: string;
}

const INK = "var(--ink)";

function HumanMouth({ mood }: { mood: CharacterMood }) {
  const common = { fill: "none", stroke: INK, strokeWidth: 3, strokeLinecap: "round" as const };
  switch (mood) {
    case "curious":
      return <circle cx="60" cy="75" r="3" fill={INK} />;
    case "happy":
      return <path d="M50 70c4 8 16 8 20 0" {...common} />;
    case "suspicious":
      return <path d="M53 75h14" {...common} />;
    case "surprised":
      return <ellipse cx="60" cy="76" rx="4.5" ry="5.5" fill={INK} />;
    case "sad":
      return <path d="M52 78c4-5 12-5 16 0" {...common} />;
    default:
      return <path d="M52 73c4 4 12 4 16 0" {...common} />;
  }
}

function HumanEyes({ mood }: { mood: CharacterMood }) {
  if (mood === "suspicious") {
    return (
      <g>
        <rect x="38" y="52" width="14" height="5" rx="2.5" fill={INK} />
        <rect x="68" y="52" width="14" height="5" rx="2.5" fill={INK} />
      </g>
    );
  }
  if (mood === "surprised") {
    return (
      <g>
        <circle cx="45" cy="54" r="7" fill={INK} />
        <circle cx="75" cy="54" r="7" fill={INK} />
        <circle cx="47.5" cy="51.5" r="2" fill="var(--paper)" />
        <circle cx="77.5" cy="51.5" r="2" fill="var(--paper)" />
      </g>
    );
  }
  if (mood === "happy") {
    return (
      <g>
        <path d="M39 56c3-6 9-6 12 0" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
        <path d="M69 56c3-6 9-6 12 0" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
      </g>
    );
  }
  if (mood === "sad") {
    return (
      <g>
        <circle cx="45" cy="55" r="5" fill={INK} />
        <circle cx="75" cy="55" r="5" fill={INK} />
        <path d="M38 46l12 3M82 46l-12 3" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
      </g>
    );
  }
  if (mood === "curious") {
    return (
      <g className="char-eye">
        <circle cx="45" cy="53" r="6.2" fill={INK} />
        <circle cx="75" cy="55" r="4.6" fill={INK} />
      </g>
    );
  }
  return (
    <g className="char-eye">
      <circle cx="45" cy="54" r="5.2" fill={INK} />
      <circle cx="75" cy="54" r="5.2" fill={INK} />
    </g>
  );
}

export function HumanCharacter({ mood = "idle", className = "", animated = true, title }: CharacterProps) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      role={title ? "img" : "presentation"}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <ellipse cx="60" cy="112" rx="30" ry="4" fill={INK} opacity="0.08" />
      <g className={animated ? "float-soft" : undefined}>
        <path
          d="M60 12c23 0 41 18 41 45 0 27-17 47-41 47S19 84 19 57c0-27 18-45 41-45Z"
          fill="var(--human)"
          stroke={INK}
          strokeWidth="3.2"
        />
        <path d="M57 13c-3-6 0-10 6-10" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        <path d="M64 4c5-1 8 2 8 6-4 1-7-1-8-6Z" fill="var(--lime)" stroke={INK} strokeWidth="2.2" />

        <path d="M22 66c-8 2-12 9-9 15" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        <path d="M98 66c8 2 12 9 9 15" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />

        <HumanEyes mood={mood} />
        <HumanMouth mood={mood} />

        <circle cx="33" cy="68" r="6" fill="var(--human-deep)" opacity="0.45" />
        <circle cx="87" cy="68" r="6" fill="var(--human-deep)" opacity="0.45" />

        <ellipse cx="45" cy="108" rx="8" ry="3.6" fill="var(--human)" stroke={INK} strokeWidth="2.6" />
        <ellipse cx="75" cy="108" rx="8" ry="3.6" fill="var(--human)" stroke={INK} strokeWidth="2.6" />
      </g>
    </svg>
  );
}

function AiMouth({ mood }: { mood: CharacterMood }) {
  const common = { fill: "none", stroke: INK, strokeWidth: 3, strokeLinecap: "round" as const };
  switch (mood) {
    case "curious":
      return <circle cx="60" cy="75" r="3" fill={INK} />;
    case "happy":
      return <path d="M51 70c4 7 14 7 18 0" {...common} />;
    case "suspicious":
      return <path d="M53 75h14" {...common} />;
    case "surprised":
      return <rect x="55" y="71" width="10" height="10" rx="3" fill={INK} />;
    case "sad":
      return <path d="M52 78c4-5 12-5 16 0" {...common} />;
    default:
      return <path d="M53 74h14" {...common} />;
  }
}

function AiEyes({ mood }: { mood: CharacterMood }) {
  if (mood === "suspicious") {
    return (
      <g>
        <rect x="38" y="52" width="14" height="5" rx="2" fill={INK} />
        <rect x="68" y="52" width="14" height="5" rx="2" fill={INK} />
      </g>
    );
  }
  if (mood === "surprised") {
    return (
      <g>
        <circle cx="45" cy="53" r="7" fill={INK} />
        <circle cx="75" cy="53" r="7" fill={INK} />
        <circle cx="47.5" cy="50.5" r="2" fill="var(--paper)" />
        <circle cx="77.5" cy="50.5" r="2" fill="var(--paper)" />
      </g>
    );
  }
  if (mood === "happy") {
    return (
      <g>
        <path d="M39 55c3-6 9-6 12 0" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
        <path d="M69 55c3-6 9-6 12 0" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
      </g>
    );
  }
  if (mood === "sad") {
    return (
      <g>
        <rect x="39" y="49" width="12" height="12" rx="4" fill={INK} />
        <rect x="69" y="49" width="12" height="12" rx="4" fill={INK} />
        <path d="M38 44l12 3M82 44l-12 3" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
      </g>
    );
  }
  if (mood === "curious") {
    return (
      <g className="char-eye">
        <rect x="38" y="46" width="14" height="16" rx="5" fill={INK} />
        <rect x="70" y="50" width="10" height="10" rx="3" fill={INK} />
      </g>
    );
  }
  return (
    <g className="char-eye">
      <rect x="39" y="47" width="13" height="14" rx="4" fill={INK} />
      <rect x="68" y="47" width="13" height="14" rx="4" fill={INK} />
    </g>
  );
}

export function AiCharacter({ mood = "idle", className = "", animated = true, title }: CharacterProps) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      role={title ? "img" : "presentation"}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <ellipse cx="60" cy="112" rx="27" ry="4" fill={INK} opacity="0.08" />
      <g className={animated ? "float-soft-slow" : undefined}>
        <path d="M60 22V12" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        <circle cx="60" cy="8.5" r="4.5" fill="var(--lime)" stroke={INK} strokeWidth="2.4" />

        <rect x="12" y="47" width="5" height="15" rx="2" fill="var(--ai)" stroke={INK} strokeWidth="2.2" />
        <rect x="103" y="47" width="5" height="15" rx="2" fill="var(--ai)" stroke={INK} strokeWidth="2.2" />

        <path d="M20 66c-7 2-10 8-8 13" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
        <path d="M100 66c7 2 10 8 8 13" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />

        <rect x="17" y="22" width="86" height="66" rx="24" fill="var(--ai)" stroke={INK} strokeWidth="3.2" />
        <rect x="39" y="87" width="42" height="19" rx="9" fill="var(--ai)" stroke={INK} strokeWidth="3" />
        <circle cx="53" cy="96.5" r="2" fill={INK} opacity="0.55" />
        <circle cx="60" cy="96.5" r="2" fill={INK} opacity="0.55" />
        <circle cx="67" cy="96.5" r="2" fill={INK} opacity="0.55" />

        <AiEyes mood={mood} />
        <AiMouth mood={mood} />

        <ellipse cx="45" cy="108" rx="8" ry="3.6" fill="var(--ai)" stroke={INK} strokeWidth="2.6" />
        <ellipse cx="75" cy="108" rx="8" ry="3.6" fill="var(--ai)" stroke={INK} strokeWidth="2.6" />
      </g>
    </svg>
  );
}

export function AnonymousOrb({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} role="presentation" aria-hidden="true">
      <circle cx="20" cy="20" r="19" fill="var(--paper)" stroke="var(--ink)" strokeWidth="2" />
      <path d="M20 1a19 19 0 0 0 0 38Z" fill="var(--human)" />
      <path d="M20 1a19 19 0 0 1 0 38Z" fill="var(--ai)" />
      <circle cx="14.5" cy="17" r="2" fill="var(--ink)" />
      <circle cx="25.5" cy="17" r="2" fill="var(--ink)" />
      <path d="M15 25c3 2.5 7 2.5 10 0" fill="none" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
