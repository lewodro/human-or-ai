"use client";

import type { GameApi } from "@/lib/game/types";
import { GuessCard } from "./GuessCard";

export function GuessScreen({ game }: { game: GameApi }) {
  const conversation = game.messages.filter((m) => m.side !== "system");
  return (
    <div className="mx-auto grid max-w-5xl gap-4 px-0 py-4 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
      <div className="order-2 lg:order-1">
        <details className="rounded-[1.5rem] border border-line bg-surface p-4">
          <summary className="cursor-pointer select-none text-sm font-medium text-muted marker:text-faint">
            Review the conversation
            <span className="ml-2 text-[10px] text-faint">{conversation.length} {conversation.length === 1 ? "message" : "messages"}</span>
          </summary>
          <div className="mt-4 max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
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
        <p className="mt-3 px-2 text-[10px] leading-relaxed text-faint">
          Response speed and typos are descriptive hints, not proof. Both humans and AI can be fast, slow, tidy, or
          messy.
        </p>
      </div>
      <div className="order-1 lg:order-2">
        <GuessCard game={game} />
      </div>
    </div>
  );
}
