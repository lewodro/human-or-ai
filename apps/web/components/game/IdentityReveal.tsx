"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { RevealPayload } from "@hoa/shared";
import { AiCharacter, HumanCharacter } from "@/components/brand/Characters";

const CONFETTI = [
  { x: -150, y: -90, color: "var(--human)", shape: "circle", rotate: 120 },
  { x: 160, y: -110, color: "var(--ai)", shape: "square", rotate: -80 },
  { x: -190, y: 40, color: "var(--lime)", shape: "square", rotate: 200 },
  { x: 200, y: 60, color: "var(--coral)", shape: "circle", rotate: 90 },
  { x: -80, y: -160, color: "var(--human)", shape: "circle", rotate: -160 },
  { x: 90, y: -170, color: "var(--ai)", shape: "square", rotate: 140 },
  { x: -220, y: -30, color: "var(--coral)", shape: "square", rotate: 60 },
  { x: 230, y: -40, color: "var(--lime)", shape: "circle", rotate: -120 },
];

export function IdentityReveal({ reveal }: { reveal: RevealPayload }) {
  const reduce = useReducedMotion();
  const [stage, setStage] = useState<"locked" | "revealed">(reduce ? "revealed" : "locked");

  useEffect(() => {
    if (reduce) {
      setStage("revealed");
      return;
    }
    const timer = setTimeout(() => setStage("revealed"), 800);
    return () => clearTimeout(timer);
  }, [reduce]);

  if (stage === "locked") {
    return (
      <div className="rounded-[2rem] border border-line bg-surface p-10 text-center">
        <div className="relative mx-auto grid h-16 w-16 place-items-center">
          <span className="radar-ring rounded-full border-2 border-ink/20" aria-hidden="true" />
          <span className="radar-ring radar-ring-delay rounded-full border-2 border-ai/60" aria-hidden="true" />
          <span className="relative grid h-12 w-12 place-items-center rounded-full border-2 border-ink/15 bg-surface">
            <span className="h-2 w-2 animate-ping rounded-full bg-ink" />
          </span>
        </div>
        <p className="mt-4 font-display text-xl font-bold">Locked in.</p>
        <p className="mt-1 text-xs text-muted">Reading the room…</p>
        <button
          type="button"
          onClick={() => setStage("revealed")}
          className="mt-5 text-[11px] text-faint underline underline-offset-2 hover:text-ink"
        >
          skip
        </button>
      </div>
    );
  }

  const isAi = reveal.truth === "bot";
  const accent = isAi ? "var(--ai)" : "var(--human)";
  const headline = isAi
    ? reveal.correct
      ? "You saw right through it."
      : "The machine fooled you."
    : reveal.correct
      ? "You trusted a person. Correctly."
      : "That was a real person.";
  const sub = `You guessed ${reveal.guess === "ai" ? "AI" : "human"} at ${reveal.confidence}% confidence. It was ${
    isAi ? "an AI" : "a human"
  }.`;

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, scale: 0.985 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: reduce ? 0 : 0.3 }}
      className={`relative overflow-hidden rounded-[2rem] border border-line ${isAi ? "bg-ai/25" : "bg-human/25"}`}
    >
      {!reduce &&
        CONFETTI.map((piece, i) => (
          <motion.span
            key={i}
            aria-hidden="true"
            className={`absolute left-1/2 top-1/2 ${piece.shape === "circle" ? "rounded-full" : "rounded-[3px]"}`}
            style={{ width: 10, height: 10, backgroundColor: piece.color }}
            initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
            animate={{ x: piece.x, y: piece.y, opacity: 0, rotate: piece.rotate }}
            transition={{ duration: 1, delay: 0.1 + i * 0.02, ease: "easeOut" }}
          />
        ))}

      <div className="relative grid gap-5 p-6 sm:grid-cols-[auto_1fr] sm:items-center sm:p-9">
        <motion.div
          className="relative"
          initial={reduce ? false : { scale: 0.7, rotate: -8, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 220, damping: 16 }}
        >
          {!reduce && (
            <>
              <span className="reveal-burst absolute inset-0 rounded-full" style={{ border: `2px solid ${accent}` }} aria-hidden="true" />
              <span className="reveal-burst reveal-burst-delay absolute inset-0 rounded-full" style={{ border: `2px solid ${accent}` }} aria-hidden="true" />
            </>
          )}
          {isAi ? (
            <AiCharacter mood={reveal.correct ? "happy" : "surprised"} className="h-28 w-28 sm:h-40 sm:w-40" animated={false} />
          ) : (
            <HumanCharacter mood={reveal.correct ? "happy" : "surprised"} className="h-28 w-28 sm:h-40 sm:w-40" animated={false} />
          )}
        </motion.div>
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0 : 0.35, delay: reduce ? 0 : 0.14, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-ink/55">The reveal</div>
          <h2 className="mt-1.5 font-display text-3xl font-bold leading-[0.98] tracking-tight sm:text-5xl">
            {headline}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink/70">{sub}</p>
          <motion.div
            initial={reduce ? false : { opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 22, delay: 0.28 }}
            className="mt-3 inline-flex items-center gap-2 rounded-full bg-surface/70 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink/60"
          >
            {isAi ? "partner: AI" : "partner: human"}
            <span className="h-1 w-1 rounded-full bg-ink/30" />
            {reveal.correct ? "correct" : "incorrect"}
          </motion.div>
        </motion.div>
      </div>
    </motion.div>
  );
}
