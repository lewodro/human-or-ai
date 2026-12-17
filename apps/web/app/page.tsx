import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AiCharacter, AnonymousOrb, HumanCharacter } from "@/components/brand/Characters";
import { HeroScene } from "@/components/brand/HeroScene";
import { ExampleChat } from "@/components/ExampleChat";
import { ButtonLink } from "@/components/ui/Button";

const STEPS = [
  {
    n: "01",
    title: "Meet a stranger",
    body: "No profile, no name, no photo. Just an anonymous chat window and 90 seconds on the clock.",
    art: <AnonymousOrb className="h-16 w-16" />,
  },
  {
    n: "02",
    title: "Talk about anything",
    body: "Ask something weird. Talk about your day. Say nothing at all. It's a conversation, not a quiz.",
    art: (
      <div className="flex flex-col gap-1.5">
        <span className="w-fit rounded-full rounded-bl-sm bg-human px-3 py-1.5 text-xs font-medium text-on-color">what's your take?</span>
        <span className="ml-6 w-fit rounded-full rounded-br-sm bg-ink px-3 py-1.5 text-xs font-medium text-paper">lol idk. you?</span>
      </div>
    ),
  },
  {
    n: "03",
    title: "Decide who's real",
    body: "Human or AI? Pick one, set your confidence, and find out whether your instincts are worth trusting.",
    art: (
      <div className="flex items-center gap-2">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-human text-sm font-bold text-on-color">H</span>
        <span className="grid h-11 w-11 place-items-center rounded-full bg-ai text-sm font-bold text-on-color">AI</span>
      </div>
    ),
  },
];

export default function HomePage() {
  return (
    <div>
      {/* hero */}
      <section className="mx-auto w-full max-w-6xl px-5 pb-10 pt-10 sm:pt-16 lg:pt-20">
        <div className="grid items-center gap-8 lg:grid-cols-[1.04fr_0.96fr] lg:gap-6">
          <div className="max-w-xl">
            <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-human" /> human
              <span className="font-normal text-faint">or</span>
              <span className="h-1.5 w-1.5 rounded-full bg-ai" /> ai
            </p>
            <h1 className="mt-5 font-display text-[clamp(3rem,8.6vw,5.5rem)] font-bold leading-[0.9] tracking-[-0.065em]">
              Can you tell{" "}
              <span className="relative inline-block whitespace-nowrap">
                who&apos;s real?
                <svg
                  className="absolute -bottom-1 left-0 w-full sm:-bottom-2"
                  viewBox="0 0 300 14"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path d="M3 10c60-7 130-8 294-3" stroke="var(--ai)" strokeWidth="7" strokeLinecap="round" fill="none" />
                </svg>
              </span>
            </h1>
            <p className="mt-7 max-w-md text-base leading-relaxed text-muted sm:text-lg">
              You have 90 seconds to chat with a stranger. Then make your guess:{" "}
              <span className="font-medium text-ink">human or AI?</span>
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <ButtonLink href="/play" size="lg" className="group">
                Play now
                <ArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" />
              </ButtonLink>
              <span className="text-xs text-muted">Free to play. No account needed.</span>
            </div>
          </div>
          <HeroScene />
        </div>
      </section>

      {/* statement */}
      <section className="border-y border-line bg-surface/45">
        <div className="mx-auto w-full max-w-6xl px-5 py-14 sm:py-20">
          <p className="max-w-4xl font-display text-[clamp(1.65rem,4.2vw,3rem)] font-medium leading-[1.12] tracking-[-0.04em]">
            The internet is full of strangers.
            <span className="text-muted"> Some of them aren&apos;t people.</span>
          </p>
        </div>
      </section>

      {/* how to play */}
      <section id="how" className="mx-auto w-full max-w-6xl scroll-mt-20 px-5 py-16 sm:py-24">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-display text-3xl font-bold leading-none tracking-tight sm:text-5xl">
            Three steps.
            <br />
            Ninety seconds.
          </h2>
          <span className="hidden pb-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted sm:block">
            How to play
          </span>
        </div>

        <ol className="mt-10 divide-y divide-line border-t border-line">
          {STEPS.map((step) => (
            <li key={step.n} className="grid items-center gap-4 py-8 sm:grid-cols-[76px_1fr_auto] sm:gap-8">
              <span className="font-display text-4xl font-bold leading-none text-human-deep sm:text-5xl">
                {step.n}
              </span>
              <div>
                <h3 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">{step.title}</h3>
                <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-muted">{step.body}</p>
              </div>
              <div className="hidden pb-1 sm:block">{step.art}</div>
            </li>
          ))}
        </ol>
      </section>

      {/* example chat */}
      <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:py-20">
        <div className="grid items-center gap-12 lg:grid-cols-[0.85fr_1.15fr]">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">A round, in miniature</p>
            <h2 className="mt-3 font-display text-4xl font-bold leading-[0.95] tracking-tight sm:text-5xl">
              It starts normal.
              <br />
              Then it gets weird.
            </h2>
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted sm:text-base">
              Every round is different because every stranger is different. Some are chatty. Some answer in three
              words. Some ask you a question you weren&apos;t ready for.
            </p>
            <div className="mt-6 flex items-center gap-3 text-[11px] text-muted">
              <span className="rounded-full bg-lime px-2.5 py-1 font-bold uppercase tracking-[0.14em] text-on-color">
                example
              </span>
              not a live conversation
            </div>
          </div>
          <ExampleChat />
        </div>
      </section>

      {/* two strangers */}
      <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:py-20">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">Two kinds of strangers.</h2>
          <p className="max-w-xs text-xs leading-relaxed text-muted">
            They show up in the same chat window, with the same bubbles and the same typing dots. You only find out after.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <article className="group relative min-h-[320px] overflow-hidden rounded-[2rem] bg-human p-7 text-on-color sm:min-h-[360px] sm:p-9">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-on-color/60">Exhibit A</p>
            <h3 className="mt-2 max-w-[14rem] font-display text-3xl font-bold leading-[1.02] tracking-tight sm:text-4xl">
              A person. Probably.
            </h3>
            <p className="mt-3 max-w-[17rem] text-sm leading-relaxed text-on-color/75">
              Types fast. Makes typos. Gets distracted. Might be at work, might be in bed, might be boring on purpose.
            </p>
            <HumanCharacter
              mood="happy"
              className="absolute -bottom-8 -right-6 h-48 w-48 transition-transform duration-700 group-hover:-rotate-3 sm:h-56 sm:w-56"
            />
          </article>

          <article className="group relative min-h-[320px] overflow-hidden rounded-[2rem] bg-ai p-7 text-on-color sm:min-h-[360px] sm:p-9">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-on-color/60">Exhibit B</p>
            <h3 className="mt-2 max-w-[14rem] font-display text-3xl font-bold leading-[1.02] tracking-tight sm:text-4xl">
              A machine. Maybe.
            </h3>
            <p className="mt-3 max-w-[17rem] text-sm leading-relaxed text-on-color/75">
              Polite. Quick. Suspiciously well-punctuated. Or pretending to be tired, bored, and bad at texting.
            </p>
            <AiCharacter
              mood="curious"
              className="absolute -bottom-8 -right-6 h-48 w-48 transition-transform duration-700 group-hover:rotate-3 sm:h-56 sm:w-56"
            />
          </article>
        </div>
        <p className="mt-4 text-center text-[11px] text-faint">
          Both are played by something. One of them is a person.
        </p>
      </section>

      {/* closing cta */}
      <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:py-20">
        <div className="relative overflow-hidden rounded-[2.5rem] border border-line bg-surface px-6 py-14 text-center sm:px-16 sm:py-20">
          <div className="flex items-end justify-center gap-1">
            <HumanCharacter mood="curious" className="h-20 w-20 sm:h-24 sm:w-24" animated={false} />
            <span className="mb-8 font-display text-xl font-bold text-muted">?</span>
            <AiCharacter mood="happy" className="h-20 w-20 sm:h-24 sm:w-24" animated={false} />
          </div>
          <h2 className="mt-5 font-display text-4xl font-bold tracking-tight sm:text-6xl">Think you can tell?</h2>
          <p className="mt-3 text-sm text-muted sm:text-base">90 seconds. One stranger. One guess.</p>
          <ButtonLink href="/play" size="lg" className="mt-8">
            Play a round
            <ArrowRight size={18} />
          </ButtonLink>
          <p className="mt-4 text-[11px] text-faint">
            18+ · some partners are AI ·{" "}
            <Link href="/terms" className="underline decoration-line underline-offset-4 hover:text-ink">
              the rules
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
