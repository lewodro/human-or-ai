"use client";

import { motion, useReducedMotion } from "motion/react";
import type { UiMessage } from "@/lib/game/types";

export function MessageBubble({ message, onRetry }: { message: UiMessage; onRetry: (id: string) => void }) {
  const reduce = useReducedMotion();

  if (message.side === "system") {
    return (
      <div className="py-1 text-center text-[10px] uppercase tracking-[0.16em] text-faint" role="status">
        {message.text}
      </div>
    );
  }

  const mine = message.side === "player";
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className={`flex ${mine ? "justify-end" : "justify-start"}`}
      data-side={message.side}
      data-status={message.status ?? "sent"}
    >
      <div className={`flex max-w-[85%] flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
        <div
          className={`rounded-[1.25rem] px-4 py-2.5 text-[14px] leading-relaxed ${
            mine
              ? "rounded-br-md bg-ink text-paper"
              : "rounded-bl-md bg-surface-2 text-ink"
          } ${message.status === "sending" ? "opacity-60" : ""}`}
        >
          {message.text}
        </div>
        {message.status === "failed" && (
          <button
            type="button"
            onClick={() => onRetry(message.id)}
            className="text-[10px] text-coral underline underline-offset-2 hover:text-ink"
          >
            failed · tap to retry
          </button>
        )}
        {message.status === "sending" && <span className="text-[10px] text-faint">sending…</span>}
      </div>
    </motion.div>
  );
}
