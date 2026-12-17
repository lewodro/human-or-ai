"use client";

import { useEffect } from "react";
import { useGame } from "@/lib/game/useGame";
import { ConversationView } from "./ConversationView";
import { ErrorState } from "./ErrorState";
import { GuessScreen } from "./GuessScreen";
import { IdleState } from "./IdleState";
import { MatchmakingState } from "./MatchmakingState";
import { RevealScreen } from "./RevealScreen";

export function GameScreen() {
  const game = useGame();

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

      {game.status === "idle" && <IdleState game={game} />}
      {game.status === "searching" && <MatchmakingState onCancel={game.cancel} />}
      {game.status === "conversation" && <ConversationView game={game} />}
      {(game.status === "guessing" || game.status === "submitting") && <GuessScreen game={game} />}
      {game.status === "revealed" && <RevealScreen game={game} />}
      {game.status === "error" && <ErrorState error={game.error} onRetry={() => void game.start()} />}
    </div>
  );
}
