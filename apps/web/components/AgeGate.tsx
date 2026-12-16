"use client";

import { useEffect, useState } from "react";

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

  function exit() {
    window.location.href = "https://www.google.com";
  }

  return (
    <>
      {status !== "ok" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/90 p-4 backdrop-blur">
          <div className="panel w-full max-w-md p-6">
            <div className="label mb-2">age check</div>
            <h2 className="mb-2 text-lg font-semibold">Are you 18 or older?</h2>
            <p className="mb-5 text-sm leading-relaxed text-muted">
              Human or AI is a chat game with strangers, and some of those strangers are AI. You must be 18+ to
              play. No personal information is needed.
              <span className="mt-2 block text-fg/70">Some partners are AI. That is the point of the game.</span>
            </p>
            <div className="flex gap-3">
              <button className="btn btn-primary flex-1" onClick={confirm} disabled={status === "loading"}>
                I&apos;m 18 or older
              </button>
              <button className="btn btn-ghost" onClick={exit}>
                exit
              </button>
            </div>
          </div>
        </div>
      )}
      {children}
    </>
  );
}
