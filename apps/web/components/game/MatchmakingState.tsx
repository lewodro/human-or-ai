"use client";

import { motion, useReducedMotion } from "motion/react";
import { AiCharacter, HumanCharacter } from "@/components/brand/Characters";
import { TypingDots } from "./TypingDots";

export function MatchmakingState({ onCancel }: { onCancel: () => void }) {
  const reduce = useReducedMotion();
  const bob = (delay: number) => ({
    animate: reduce ? undefined : { y: [0, -6, 0] },
    transition: reduce ? undefined : { repeat: Infinity, duration: 2.2, ease: "easeInOut" as const, delay },
  });

  return (
    <div
      className="mx-auto flex max-w-md flex-col items-center px-2 py-16 text-center"
      data-state="searching"
      aria-live="polite"
    >
      <div className="relative h-44 w-full max-w-xs">
        <div className="pointer-events-none absolute inset-x-4 bottom-1 top-0 grid place-items-center" aria-hidden="true">
          <span className="radar-ring rounded-full border border-line" />
          <span className="radar-ring radar-ring-delay rounded-full border border-ai/60" />
          <motion.span
            className="h-36 w-36 rounded-full"
            style={{
              background:
                "conic-gradient(from 0deg, transparent 0deg, color-mix(in srgb, var(--ai) 34%, transparent) 55deg, transparent 95deg)",
            }}
            animate={reduce ? undefined : { rotate: 360 }}
            transition={reduce ? undefined : { repeat: Infinity, duration: 2.8, ease: "linear" }}
          />
        </div>
        <motion.div className="absolute bottom-0 left-2" {...bob(0)}>
          <HumanCharacter mood="curious" className="h-28 w-28" animated={false} />
        </motion.div>
        <motion.div className="absolute bottom-0 right-2" {...bob(0.45)}>
          <AiCharacter mood="idle" className="h-28 w-28" animated={false} />
        </motion.div>
        <motion.div
          className="absolute left-0 right-0 top-0 mx-auto w-fit rounded-full border border-line bg-surface px-4 py-2 shadow-sm"
          {...bob(0.2)}
        >
          <TypingDots />
        </motion.div>
      </div>
      <motion.h2
        initial={reduce ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduce ? 0 : 0.35, delay: reduce ? 0 : 0.1 }}
        className="mt-8 font-display text-3xl font-bold tracking-tight"
      >
        Finding someone for you…
      </motion.h2>
      <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">
        Somewhere out there, someone&apos;s waiting to talk.
      </p>
      <div className="search-sweep mt-5 h-1 w-40 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
        <span className="search-sweep-bar block h-full w-1/2 rounded-full bg-ai" />
      </div>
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
