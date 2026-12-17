"use client";

import { useEffect, useState } from "react";
import { AiCharacter, HumanCharacter } from "./brand/Characters";

const KEY = "hoa_age_ok";

export function AgeGate({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<"loading" | "locked" | "ok">("loading");

  useEffect(() => {
    setStatus(localStorage.getItem(KEY) === "1" ? "ok" : "locked");
  }, []);

  function confirm() {
    localStorage.setItem(KEY, "1");
    setStatus("ok");
  }

  return (
    <>
      {status === "locked" && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/35 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="age-title"
        >
          <div className="w-full max-w-md rounded-[2rem] border border-line bg-surface p-7 shadow-2xl">
            <div className="mb-5 flex items-end justify-center gap-1">
              <HumanCharacter mood="curious" className="h-20 w-20" animated={false} />
              <span className="mb-7 font-display text-2xl font-bold text-muted">?</span>
              <AiCharacter mood="idle" className="h-20 w-20" animated={false} />
            </div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">Before you jump in</p>
            <h2 id="age-title" className="mt-1 font-display text-2xl font-bold tracking-tight">
              Are you 18 or older?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              You&apos;ll be chatting with strangers, and some of them are AI. Keep personal details out of the chat.
            </p>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <button onClick={confirm} className="tap flex-1 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-paper hover:opacity-90">
                I&apos;m 18 or older
              </button>
              <a
                href="https://www.google.com"
                className="tap rounded-full border border-line px-5 py-3 text-center text-sm font-medium text-muted hover:bg-surface-2"
              >
                Not yet
              </a>
            </div>
            <p className="mt-4 text-center text-[10px] leading-relaxed text-faint">
              No account needed. Chat logs are kept for at most 30 days.
            </p>
          </div>
        </div>
      )}
      {children}
    </>
  );
}
