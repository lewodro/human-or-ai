"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { AnonymousOrb } from "./brand/Characters";
import { cn } from "@/lib/cn";

const MESSAGES = [
  { side: "them", text: "ok weird question. where u from?" },
  { side: "you", text: "why" },
  { side: "them", text: "idk just curious. florida btw" },
] as const;

export function ExampleChat() {
  const [guess, setGuess] = useState<"human" | "ai" | null>(null);
  const reduce = useReducedMotion();

  return (
    <div className="relative">
      <div className="overflow-hidden rounded-[2rem] border border-line bg-surface shadow-[0_30px_80px_-50px_rgba(36,36,32,0.5)]">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div className="flex items-center gap-3">
            <AnonymousOrb className="h-9 w-9" />
            <div>
              <div className="text-sm font-semibold leading-none">stranger</div>
              <div className="mt-1 text-[10px] uppercase tracking-[0.16em] text-faint">anonymous · 60 seconds</div>
            </div>
          </div>
          <div className="rounded-full border border-line px-3 py-1 text-[11px] tabular-nums text-muted">00:54</div>
        </div>

        <div className="space-y-3 px-4 py-5 sm:px-5">
          {MESSAGES.map((message, index) => (
            <motion.div
              key={index}
              initial={reduce ? false : { opacity: 0, x: message.side === "you" ? 18 : -18, y: 6 }}
              animate={{ opacity: 1, x: 0, y: 0 }}
              transition={
                reduce
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 360, damping: 26, delay: 0.08 * index }
              }
              className={cn("flex", message.side === "you" ? "justify-end" : "justify-start")}
            >
              <div
                className={cn(
                  "max-w-[82%] rounded-[1.2rem] px-4 py-2.5 text-[13px] leading-relaxed",
                  message.side === "you"
                    ? "rounded-br-md bg-ink text-paper"
                    : "rounded-bl-md border border-line bg-paper text-ink",
                )}
              >
                {message.text}
              </div>
            </motion.div>
          ))}
          <div className="flex items-center gap-2 pl-1 text-[11px] text-muted">
            <span className="flex gap-1 rounded-full border border-line bg-paper px-3 py-2">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="typing-dot h-1.5 w-1.5 rounded-full bg-muted"
                  style={{ animationDelay: `${i * 0.14}s` }}
                />
              ))}
            </span>
            stranger is typing
          </div>
        </div>

        <div className="border-t border-line p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Your call?</span>
            <div className="flex gap-2" role="group" aria-label="Example guess">
              <button
                type="button"
                onClick={() => setGuess("human")}
                aria-pressed={guess === "human"}
                className={cn(
                  "tap rounded-full border px-4 py-1.5 text-xs font-semibold",
                  guess === "human" ? "border-ink bg-human text-on-color" : "border-line text-muted hover:text-ink",
                )}
              >
                human
              </button>
              <button
                type="button"
                onClick={() => setGuess("ai")}
                aria-pressed={guess === "ai"}
                className={cn(
                  "tap rounded-full border px-4 py-1.5 text-xs font-semibold",
                  guess === "ai" ? "border-ink bg-ai text-on-color" : "border-line text-muted hover:text-ink",
                )}
              >
                ai
              </button>
            </div>
          </div>
          <div className="mt-3 min-h-[2.25rem]" aria-live="polite">
            {guess ? (
              <motion.p
                key={guess}
                initial={reduce ? false : { opacity: 0, y: 8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 24 }}
                className="text-[12px] leading-relaxed text-muted"
              >
                {guess === "human" ? "A person. Maybe." : "A machine. Maybe."}{" "}
                <span className="text-ink">No spoilers.</span> That&apos;s the game.
              </motion.p>
            ) : (
              <p className="text-[12px] leading-relaxed text-faint">Pick one. You won&apos;t be told either way.</p>
            )}
          </div>
        </div>
      </div>
      <div className="wiggle-soft absolute -right-2 -top-3 rotate-3 rounded-full bg-lime px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-on-color shadow-sm">
        example
      </div>
    </div>
  );
}
