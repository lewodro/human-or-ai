"use client";

import { motion, useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
import { scoreVote } from "@hoa/shared";
import { AiCharacter, HumanCharacter } from "@/components/brand/Characters";
import { Button } from "@/components/ui/Button";
import type { GameApi } from "@/lib/game/types";
import { cn } from "@/lib/cn";
import { ConfidenceSelector } from "./ConfidenceSelector";

export function GuessCard({ game }: { game: GameApi }) {
  const reduce = useReducedMotion();
  const win = scoreVote({ correct: true, confidence: game.confidence, streak: game.streak });
  const lose = scoreVote({ correct: false, confidence: game.confidence, streak: game.streak });

  return (
    <div className="rounded-[1.75rem] border border-line bg-surface p-5 sm:p-7" data-state="guessing">
      <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">The decision</div>
      <h2 className="mt-1 font-display text-3xl font-bold leading-none tracking-tight sm:text-4xl">
        So, who were you
        <br />
        talking to?
      </h2>
      <p className="mt-2 text-xs text-muted">No hints. No second chance.</p>

      <div className="mt-5 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Who were you talking to?">
        <button
          type="button"
          role="radio"
          aria-checked={game.guess === "human"}
          onClick={() => game.setGuess("human")}
          className={cn(
            "tap relative flex min-h-[160px] flex-col items-center justify-center gap-1 rounded-[1.4rem] border-2 px-3 py-4 text-center",
            game.guess === "human"
              ? "border-ink bg-human/45"
              : "border-line bg-human/20 hover:border-ink/30",
          )}
        >
          <HumanCharacter
            mood={game.guess === "human" ? "happy" : "curious"}
            className="h-20 w-20 sm:h-24 sm:w-24"
            animated={false}
          />
          <span className="font-display text-lg font-bold">Human</span>
          <span className="text-[10px] text-ink/60">a person behind the keyboard</span>
          {game.guess === "human" && (
            <span className="absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-full bg-ink text-paper">
              <Check size={14} />
            </span>
          )}
        </button>

        <button
          type="button"
          role="radio"
          aria-checked={game.guess === "ai"}
          onClick={() => game.setGuess("ai")}
          className={cn(
            "tap relative flex min-h-[160px] flex-col items-center justify-center gap-1 rounded-[1.4rem] border-2 px-3 py-4 text-center",
            game.guess === "ai" ? "border-ink bg-ai/45" : "border-line bg-ai/20 hover:border-ink/30",
          )}
        >
          <AiCharacter
            mood={game.guess === "ai" ? "happy" : "idle"}
            className="h-20 w-20 sm:h-24 sm:w-24"
            animated={false}
          />
          <span className="font-display text-lg font-bold">AI</span>
          <span className="text-[10px] text-ink/60">a machine behind the keyboard</span>
          {game.guess === "ai" && (
            <span className="absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-full bg-ink text-paper">
              <Check size={14} />
            </span>
          )}
        </button>
      </div>

      {game.guess && (
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="mt-6 border-t border-line pt-5"
        >
          <ConfidenceSelector confidence={game.confidence} onChange={game.setConfidence} />

          <div className="mt-5 grid grid-cols-2 gap-2 text-center text-[11px]">
            <div className="rounded-xl bg-lime/45 px-2 py-2">
              <div className="text-muted">If you&apos;re right</div>
              <div className="font-semibold text-ink">+{win.points} pts</div>
            </div>
            <div className="rounded-xl bg-coral/20 px-2 py-2">
              <div className="text-muted">If you&apos;re wrong</div>
              <div className="font-semibold text-ink">{lose.points} pts</div>
            </div>
          </div>
        </motion.div>
      )}

      <Button
        size="lg"
        className="mt-5 w-full"
        disabled={!game.guess || game.submitting}
        onClick={() => void game.submitVote()}
      >
        {game.submitting ? "Locking in…" : "Lock in my guess"}
      </Button>
      <p className="mt-2 text-center text-[10px] text-faint">Points only. No money involved.</p>
    </div>
  );
}
