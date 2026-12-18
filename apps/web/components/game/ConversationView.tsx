"use client";

import { useEffect, useRef, useState } from "react";
import { Flag, X } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { AnonymousOrb } from "@/components/brand/Characters";
import type { GameApi } from "@/lib/game/types";
import { MessageBubble } from "./MessageBubble";
import { MessageComposer } from "./MessageComposer";
import { RoundTimer } from "./RoundTimer";
import { TypingDots } from "./TypingDots";

const REASONS = ["harassment", "sexual", "spam", "hate", "other"];

export function ConversationView({ game }: { game: GameApi }) {
  const [reportOpen, setReportOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const atBottomRef = useRef(true);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (atBottomRef.current) {
      el.scrollTo({ top: el.scrollHeight, behavior: reduce ? "auto" : "smooth" });
    }
  }, [game.messages, game.typing, reduce]);

  const showStarters = !game.messages.some((m) => m.side === "player");

  return (
    <div
      className="chat-shell flex h-[calc(100dvh-10rem)] min-h-[440px] max-h-[760px] flex-col overflow-hidden rounded-[1.75rem] border border-line bg-surface shadow-[0_30px_90px_-60px_rgba(36,36,32,0.55)] sm:mx-auto sm:max-w-3xl"
      data-state="conversation"
    >
      <div className="flex items-center justify-between gap-2 border-b border-line bg-surface px-3 py-2.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <AnonymousOrb className="h-8 w-8 shrink-0" />
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold leading-none">stranger</div>
            <div className="mt-1 hidden text-[9px] uppercase tracking-[0.14em] text-faint sm:block">
              anonymous · may be human or AI
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <RoundTimer remainingMs={game.remainingMs} totalMs={game.match?.durationMs} />
          <button
            type="button"
            onClick={() => setReportOpen((v) => !v)}
            aria-label="Report this stranger"
            aria-expanded={reportOpen}
            className="tap ml-1 grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
          >
            <Flag size={15} />
          </button>
          <button
            type="button"
            onClick={game.endChat}
            aria-label="End chat and make your guess"
            className="tap grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
          >
            <X size={17} />
          </button>
        </div>
      </div>

      {reportOpen && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-paper px-3 py-2 text-[11px] sm:px-4">
          {game.reported ? (
            <span className="text-ink">Report sent. Thanks for flagging it.</span>
          ) : (
            <>
              <span className="text-muted">Report:</span>
              {REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => void game.report(reason)}
                  className="rounded-full border border-line px-2.5 py-1 text-muted hover:border-coral/60 hover:text-coral"
                >
                  {reason}
                </button>
              ))}
            </>
          )}
          <button
            type="button"
            onClick={() => setReportOpen(false)}
            className="ml-auto text-faint hover:text-ink"
            aria-label="Close report menu"
          >
            close
          </button>
        </div>
      )}

      <div
        ref={scrollRef}
        onScroll={() => {
          const el = scrollRef.current;
          if (!el) return;
          atBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 90;
        }}
        className="flex-1 space-y-3 overflow-y-auto px-4 py-5"
        role="log"
        aria-label="Conversation with an anonymous stranger"
      >
        {game.messages.map((message) => (
          <MessageBubble key={message.id} message={message} onRetry={(id) => void game.retry(id)} />
        ))}
        {game.typing && (
          <div
            className="bubble-in flex items-center gap-2 text-[11px] text-muted"
            aria-label="Stranger is typing"
          >
            <span className="rounded-full rounded-bl-md border border-line bg-paper px-3 py-2">
              <TypingDots />
            </span>
            <span className="animate-pulse">typing</span>
          </div>
        )}
      </div>

      {game.remainingMs > 0 ? (
        <MessageComposer
          value={game.draft}
          onChange={game.setDraft}
          onSend={(text) => void game.send(text)}
          disabled={game.status !== "conversation"}
          showStarters={showStarters}
        />
      ) : (
        <div className="safe-bottom border-t border-line bg-surface p-4 text-center">
          <p className="text-sm text-muted">Time&apos;s up.</p>
          <button
            type="button"
            onClick={game.endChat}
            className="tap mt-2 rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-paper"
          >
            Make your guess →
          </button>
        </div>
      )}
    </div>
  );
}
