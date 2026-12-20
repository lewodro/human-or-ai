"use client";

import { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useGame } from "@/lib/game/useGame";
import { ConversationView } from "./ConversationView";
import { ErrorState } from "./ErrorState";
import { GuessScreen } from "./GuessScreen";
import { IdleState } from "./IdleState";
import { MatchmakingState } from "./MatchmakingState";
import { RevealScreen } from "./RevealScreen";

export function GameScreen({ challenge = false }: { challenge?: boolean }) {
  const game = useGame();
  const reduce = useReducedMotion();
  // "submitting" keeps the guess screen mounted so the button can show its pending label.
  const phase = game.status === "submitting" ? "guessing" : game.status;

  // On short screens the idle CTA can sit below the fold; once a round starts (or the
  // phase changes), bring the top of the new screen back into view.
  useEffect(() => {
    if (game.status === "idle" || game.status === "revealed") return;
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [game.status]);

  return (
    <div className="relative">
      {game.error && game.status !== "error" && (
        <div
          role="alert"
          className="mx-auto mb-3 flex max-w-3xl items-center justify-between gap-3 rounded-xl border border-coral/40 bg-coral/10 px-3 py-2 text-xs text-ink"
        >
          <span>{game.error}</span>
          <button
            type="button"
            onClick={game.dismissError}
            className="shrink-0 text-[10px] uppercase tracking-wider text-muted hover:text-ink"
          >
            dismiss
          </button>
        </div>
      )}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={phase}
          initial={reduce ? false : { opacity: 0, y: 14, scale: 0.995 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? undefined : { opacity: 0, y: -10, scale: 0.995 }}
          transition={{ duration: reduce ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
          {phase === "idle" && <IdleState game={game} challenge={challenge} />}
          {phase === "searching" && <MatchmakingState onCancel={game.cancel} />}
          {phase === "conversation" && <ConversationView game={game} />}
          {phase === "guessing" && <GuessScreen game={game} />}
          {phase === "revealed" && <RevealScreen game={game} />}
          {phase === "error" && <ErrorState error={game.error} onRetry={() => void game.start()} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
