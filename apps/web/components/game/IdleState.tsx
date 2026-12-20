"use client";

import { motion, useReducedMotion } from "motion/react";
import { Button } from "@/components/ui/Button";
import { AiCharacter, HumanCharacter } from "@/components/brand/Characters";
import type { GameApi } from "@/lib/game/types";

const EASE = [0.22, 1, 0.36, 1] as const;

export function IdleState({ game, challenge = false }: { game: GameApi; challenge?: boolean }) {
  const reduce = useReducedMotion();
  const rise = (delay: number) => ({
    initial: reduce ? false : { opacity: 0, y: 16 },
    animate: { opacity: 1, y: 0 },
    transition: reduce ? { duration: 0 } : { duration: 0.5, delay, ease: EASE },
  });

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-2 py-10 text-center sm:py-16" data-state="idle">
      <motion.div {...rise(0)} className="flex items-end justify-center">
        <HumanCharacter mood="curious" className="h-24 w-24 sm:h-28 sm:w-28" />
        <span className="wiggle-soft mb-9 inline-block font-display text-2xl font-bold text-muted">?</span>
        <AiCharacter mood="idle" className="h-24 w-24 sm:h-28 sm:w-28" />
      </motion.div>
      <motion.h1
        {...rise(0.08)}
        className="mt-6 font-display text-4xl font-bold leading-[0.95] tracking-tight sm:text-5xl"
      >
        {challenge ? (
          <>
            Someone thinks
            <br />
            you can&apos;t tell.
          </>
        ) : (
          <>
            Ready to meet
            <br />
            a stranger?
          </>
        )}
      </motion.h1>
      <motion.p {...rise(0.15)} className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
        {challenge
          ? "Prove them wrong. 60 seconds of chat, then one question: were you talking to a human or an AI?"
          : "60 seconds of chat. Then one question: were you talking to a human or an AI?"}
      </motion.p>
      <motion.div {...rise(0.22)} className="mt-7">
        <Button onClick={() => void game.start()} size="lg" className="hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-24px_rgba(36,36,32,0.6)]">
          {challenge ? "Take the challenge" : "Start a round"}
        </Button>
      </motion.div>
      <motion.p {...rise(0.3)} className="mt-5 max-w-sm text-[11px] leading-relaxed text-faint">
        You may be matched with a human or an AI. Don&apos;t share personal information. 18+.
      </motion.p>
    </div>
  );
}
