"use client";

import { ArrowRight, RotateCcw } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { GameApi } from "@/lib/game/types";
import { shareResult } from "@/lib/share-client";
import { sharedFromReveal } from "@/lib/viral";
import { Button } from "@/components/ui/Button";
import { IdentityReveal } from "./IdentityReveal";
import { ResultSummary } from "./ResultSummary";
import { ShareCard } from "./ShareCard";

const EASE = [0.22, 1, 0.36, 1] as const;

export function RevealScreen({ game }: { game: GameApi }) {
  const reduce = useReducedMotion();
  const reveal = game.reveal;
  if (!reveal) return null;

  const conversation = game.messages.filter((m) => m.side !== "system");
  // The last lines make the share copy and card: the partner's line is the punchline,
  // the player's line is the setup.
  const lastOf = (side: "player" | "partner") =>
    [...conversation].reverse().find((m) => m.side === side)?.text;
  const shared = sharedFromReveal(reveal, {
    partnerLine: lastOf("partner"),
    playerLine: lastOf("player"),
  });
  const rise = (delay: number) => ({
    initial: reduce ? false : { opacity: 0, y: 18 },
    animate: { opacity: 1, y: 0 },
    transition: reduce ? { duration: 0 } : { duration: 0.45, delay, ease: EASE },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-4 py-4" data-state="revealed">
      <IdentityReveal reveal={reveal} />

      <motion.div {...rise(0.16)} className="grid gap-4 sm:grid-cols-2">
        <ResultSummary reveal={reveal} />
        <div className="rounded-[1.5rem] border border-line bg-surface p-5">
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">Your partner</div>
          {reveal.persona ? (
            <>
              <p className="mt-2 font-display text-xl font-bold leading-tight">An AI persona.</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {reveal.persona.age} · {reveal.persona.job} · {reveal.persona.country} · feeling{" "}
                {reveal.persona.mood}.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-ai/30 px-2.5 py-1 text-[10px] font-semibold">{reveal.persona.archetype}</span>
                <span className="rounded-full border border-line px-2.5 py-1 text-[10px] text-muted">
                  difficulty: {reveal.persona.difficulty}
                </span>
              </div>
            </>
          ) : (
            <>
              <p className="mt-2 font-display text-xl font-bold leading-tight">A real person.</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Another player, matched from the queue. No persona, no script.
              </p>
            </>
          )}
        </div>
      </motion.div>

      <motion.section {...rise(0.24)} className="rounded-[1.5rem] border border-line bg-surface p-5">
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">Possible tells</div>
          <span className="text-[9px] text-faint">descriptive, not proof</span>
        </div>
        <ul className="mt-3 space-y-2">
          {reveal.tells.map((tell) => (
            <li key={tell.id} className="flex items-start gap-3 rounded-xl bg-paper px-3 py-2.5">
              <span
                className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] ${
                  tell.favors === "ai"
                    ? "bg-ai/40 text-ink"
                    : tell.favors === "human"
                      ? "bg-human/50 text-ink"
                      : "border border-line text-muted"
                }`}
              >
                {tell.favors}
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold">{tell.label}</div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-muted">{tell.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </motion.section>

      <motion.div {...rise(0.32)}>
        <ShareCard share={shared} />
      </motion.div>

      <motion.div {...rise(0.4)} className="flex flex-wrap gap-3">
        <Button size="lg" onClick={() => void game.playAgain()}>
          <RotateCcw size={16} />
          Play again
        </Button>
        <Button
          variant="outline"
          size="lg"
          onClick={() => {
            void shareResult(shared);
          }}
        >
          Challenge a friend
          <ArrowRight size={16} />
        </Button>
      </motion.div>

      <details className="rounded-[1.5rem] border border-line bg-surface p-4">
        <summary className="cursor-pointer select-none text-sm font-medium text-muted">
          Review the conversation
          <span className="ml-2 text-[10px] text-faint">{conversation.length} {conversation.length === 1 ? "message" : "messages"}</span>
        </summary>
        <div className="mt-4 space-y-2.5">
          {conversation.map((m) => (
            <div key={m.id} className={`flex ${m.side === "player" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-[13px] leading-relaxed ${
                  m.side === "player" ? "rounded-br-md bg-ink text-paper" : "rounded-bl-md bg-surface-2 text-ink"
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
