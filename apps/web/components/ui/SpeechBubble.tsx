import { cn } from "@/lib/cn";

type Tone = "human" | "ai" | "surface";

const tones: Record<Tone, string> = {
  human: "bg-human text-ink",
  ai: "bg-ai text-ink",
  surface: "bg-surface text-ink border border-line",
};

export function SpeechBubble({
  children,
  tone = "surface",
  className,
  tail = "bottom",
}: {
  children: React.ReactNode;
  tone?: Tone;
  className?: string;
  tail?: "bottom" | "left" | "none";
}) {
  return (
    <div
      className={cn(
        "relative rounded-[1.15rem] px-4 py-2.5 text-[13px] font-medium leading-snug shadow-[0_6px_0_rgba(36,36,32,0.04)]",
        tones[tone],
        className,
      )}
    >
      {children}
      {tail === "bottom" && (
        <span
          aria-hidden="true"
          className={cn(
            "absolute -bottom-1.5 left-5 h-3.5 w-3.5 rotate-45 rounded-[3px]",
            tone === "human" ? "bg-human" : tone === "ai" ? "bg-ai" : "border-b border-r border-line bg-surface",
          )}
        />
      )}
      {tail === "left" && (
        <span
          aria-hidden="true"
          className={cn(
            "absolute -left-1.5 top-4 h-3.5 w-3.5 rotate-45 rounded-[3px]",
            tone === "human" ? "bg-human" : tone === "ai" ? "bg-ai" : "border-b border-l border-line bg-surface",
          )}
        />
      )}
    </div>
  );
}
