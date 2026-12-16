import Link from "next/link";
import { TypingDots } from "@/components/TypingDots";

const STEPS = [
  {
    n: "01",
    title: "chat for 90s",
    body: "Anonymous. Free text. Typing indicators. The other side might be a person in a queue or a language model wearing a persona.",
  },
  {
    n: "02",
    title: "make the call",
    body: "Human or AI, plus a confidence slider from 50 to 100%. Confidence pays both ways: bigger win, bigger loss.",
  },
  {
    n: "03",
    title: "read the tells",
    body: "The reveal shows what actually happened: reply timing, typos, double texts, question rate. Then the leaderboard updates.",
  },
];

export default function HomePage() {
  return (
    <div className="flex flex-col gap-12 pt-6 sm:gap-16 sm:pt-12">
      <section className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
        <div>
          <div className="chip mb-5">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-neon" />
            live · phase a
          </div>
          <h1 className="text-5xl font-bold leading-[0.95] tracking-tighter sm:text-7xl">
            HUMAN
            <span className="text-muted"> or </span>
            <span className="glow text-neon">AI?</span>
          </h1>
          <p className="mt-6 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
            90 seconds. One anonymous stranger. Chat about anything, then bet on what you were talking to.
            Real people and language models answer the same way. Most players can&apos;t tell.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/play" className="btn btn-primary px-6 py-3 text-base">
              ▶ play now
            </Link>
            <Link href="/leaderboard" className="btn btn-ghost px-5 py-3">
              leaderboard
            </Link>
          </div>
          <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-[11px] text-muted">
            <span>
              <span className="text-fg">90s</span> per round
            </span>
            <span>
              <span className="text-fg">50–100%</span> confidence bet
            </span>
            <span>
              <span className="text-fg">+100</span> per correct read
            </span>
          </div>
        </div>

        <div className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <span className="text-[11px] text-muted">~/match/7f3a</span>
            <span className="chip">01:12 left</span>
          </div>
          <div className="space-y-3 p-4 text-[13px] sm:text-sm">
            <div className="text-muted">
              <span className="text-violet">stranger:</span> hey, what do you do for fun
            </div>
            <div className="text-fg">
              <span className="text-neon">you:</span> mostly games and cooking. you?
            </div>
            <div className="text-muted">
              <span className="text-violet">stranger:</span> lol idk, work and sleep mostly
            </div>
            <div className="text-muted">
              <span className="text-violet">stranger:</span> what are you making
            </div>
            <div className="flex items-center gap-2 text-muted">
              <span className="text-violet">stranger</span> <TypingDots />
            </div>
          </div>
          <div className="border-t border-line p-4">
            <div className="label mb-2">your call</div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded border border-line px-3 py-2 text-center text-xs text-muted">human</div>
              <div className="rounded border border-neon/40 bg-neon/5 px-3 py-2 text-center text-xs text-neon">
                ai
              </div>
            </div>
            <div className="mt-4 h-1 rounded bg-line">
              <div className="h-1 w-2/3 rounded bg-neon" />
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-muted">
              <span>confidence</span>
              <span>70%</span>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-sm uppercase tracking-[0.2em] text-muted">how it works</h2>
          <span className="text-[11px] text-muted">no signup · anonymous session</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {STEPS.map((step) => (
            <div key={step.n} className="panel p-5">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[11px] text-neon">{step.n}</span>
                <span className="h-px flex-1 bg-line" />
              </div>
              <h3 className="mb-2 text-sm font-semibold">{step.title}</h3>
              <p className="text-xs leading-relaxed text-muted">{step.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
