"use client";

import { useState } from "react";
import { AnonymousOrb } from "./brand/Characters";
import { cn } from "@/lib/cn";

const MESSAGES = [
  { side: "them", text: "ok weird question. do you like your job?" },
  { side: "you", text: "define like" },
  { side: "them", text: "lol fair. what do you do then" },
] as const;

export function ExampleChat() {
  const [guess, setGuess] = useState<"human" | "ai" | null>(null);

  return (
    <div className="relative">
      <div className="overflow-hidden rounded-[2rem] border border-line bg-surface shadow-[0_30px_80px_-50px_rgba(36,36,32,0.5)]">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div className="flex items-center gap-3">
            <AnonymousOrb className="h-9 w-9" />
            <div>
              <div className="text-sm font-semibold leading-none">stranger</div>
              <div className="mt-1 text-[10px] uppercase tracking-[0.16em] text-faint">anonymous · 90 seconds</div>
            </div>
          </div>
          <div className="rounded-full border border-line px-3 py-1 text-[11px] tabular-nums text-muted">01:12</div>
        </div>

        <div className="space-y-3 px-4 py-5 sm:px-5">
          {MESSAGES.map((message, index) => (
            <div key={index} className={cn("flex", message.side === "you" ? "justify-end" : "justify-start")}>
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
            </div>
          ))}
          <div className="flex items-center gap-2 pl-1 text-[11px] text-muted">
            <span className="flex gap-1 rounded-full border border-line bg-paper px-3 py-2">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted" />
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted [animation-delay:150ms]" />
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted [animation-delay:300ms]" />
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
              <p className="text-[12px] leading-relaxed text-muted">
                {guess === "human" ? "A person. Maybe." : "A machine. Maybe."}{" "}
                <span className="text-ink">No spoilers.</span> That&apos;s the game.
              </p>
            ) : (
              <p className="text-[12px] leading-relaxed text-faint">Pick one. You won&apos;t be told either way.</p>
            )}
          </div>
        </div>
      </div>
      <div className="absolute -right-2 -top-3 rotate-3 rounded-full bg-lime px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-on-color shadow-sm">
        example
      </div>
    </div>
  );
}
