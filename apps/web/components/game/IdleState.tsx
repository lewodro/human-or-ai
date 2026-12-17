"use client";

import { Button } from "@/components/ui/Button";
import { AiCharacter, HumanCharacter } from "@/components/brand/Characters";
import type { GameApi } from "@/lib/game/types";

export function IdleState({ game }: { game: GameApi }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-2 py-10 text-center sm:py-16" data-state="idle">
      <div className="flex items-end justify-center">
        <HumanCharacter mood="curious" className="h-24 w-24 sm:h-28 sm:w-28" />
        <span className="mb-9 font-display text-2xl font-bold text-muted">?</span>
        <AiCharacter mood="idle" className="h-24 w-24 sm:h-28 sm:w-28" />
      </div>
      <h1 className="mt-6 font-display text-4xl font-bold leading-[0.95] tracking-tight sm:text-5xl">
        Ready to meet
        <br />
        a stranger?
      </h1>
      <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
        90 seconds of chat. Then one question: were you talking to a human or an AI?
      </p>
      <Button onClick={() => void game.start()} size="lg" className="mt-7">
        Start a round
      </Button>
      <p className="mt-5 max-w-sm text-[11px] leading-relaxed text-faint">
        You may be matched with a human or an AI. Don&apos;t share personal information. 18+.
      </p>
    </div>
  );
}
