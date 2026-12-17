"use client";

import { AiCharacter, HumanCharacter } from "@/components/brand/Characters";
import { TypingDots } from "./TypingDots";

export function MatchmakingState({ onCancel }: { onCancel: () => void }) {
  return (
    <div
      className="mx-auto flex max-w-md flex-col items-center px-2 py-16 text-center"
      data-state="searching"
      aria-live="polite"
    >
      <div className="relative h-40 w-full max-w-xs">
        <HumanCharacter mood="curious" className="absolute bottom-0 left-2 h-28 w-28" />
        <AiCharacter mood="idle" className="absolute bottom-0 right-2 h-28 w-28" />
        <div className="absolute left-1/2 top-0 -translate-x-1/2 rounded-full border border-line bg-surface px-4 py-2">
          <TypingDots />
        </div>
      </div>
      <h2 className="mt-8 font-display text-3xl font-bold tracking-tight">Finding someone for you…</h2>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">
        Somewhere out there, someone&apos;s waiting to talk.
      </p>
      <button
        type="button"
        onClick={onCancel}
        className="tap mt-6 rounded-full border border-line px-5 py-2.5 text-sm font-medium text-muted hover:bg-surface-2 hover:text-ink"
      >
        Cancel
      </button>
      <p className="mt-6 max-w-xs text-[10px] leading-relaxed text-faint">
        Humans and AI are matched the same way. You won&apos;t be told which is which.
      </p>
    </div>
  );
}
