import { ArrowRight, Trophy } from "lucide-react";
import { AiCharacter, HumanCharacter } from "@/components/brand/Characters";
import { ButtonLink } from "@/components/ui/Button";
import { isCorrect, shareBadge, shareLead, shareVerdict, type SharedResult } from "@/lib/viral";

/**
 * The landing page a shared result link opens. Everything shown here comes from the URL,
 * so the page needs no database lookup and works for as long as the link exists. Its
 * only job: make the visitor want to play their own 60-second round.
 */
export function SharedResultView({ result }: { result: SharedResult | null }) {
  if (!result) return <GenericChallenge />;

  const correct = isCorrect(result);
  const isAi = result.truth === "ai";

  return (
    <div className="mx-auto w-full max-w-4xl px-5 py-8 sm:py-14" data-share-result="valid">
      <p className="flex items-center justify-center gap-2 text-center text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">
        <span className={`h-1.5 w-1.5 rounded-full ${isAi ? "bg-ai-deep" : "bg-human-deep"}`} />
        a round of human or ai · 60 seconds
      </p>

      <section
        className={`relative mt-5 overflow-hidden rounded-[2.25rem] border border-line ${isAi ? "bg-ai/25" : "bg-human/25"}`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full bg-surface/50 blur-2xl"
        />
        <div className="relative grid gap-6 p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-10">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-on-color ${
                  correct ? "bg-lime" : "bg-coral"
                }`}
              >
                {shareBadge(result)}
              </span>
              <span className="text-[11px] font-medium text-ink/55">someone just played a round</span>
            </div>

            <p className="mt-5 text-sm font-medium text-ink/70 sm:text-base">{shareLead(result)}</p>
            <h1 className="mt-1.5 font-display text-5xl font-bold leading-[0.95] tracking-[-0.045em] sm:text-7xl">
              {shareVerdict(result)}
            </h1>

            {(result.playerLine || result.partnerLine) && (
              <div className="mt-6 flex flex-col gap-2">
                {result.playerLine && (
                  <div className="ml-auto max-w-[88%] rounded-2xl rounded-br-md bg-ink px-4 py-2 text-sm font-medium leading-snug text-paper sm:text-base">
                    {result.playerLine}
                  </div>
                )}
                {result.partnerLine && (
                  <div className="mr-auto max-w-[88%] rounded-2xl rounded-bl-md border border-ink/10 bg-surface px-4 py-2.5">
                    <div className="text-[9px] font-semibold uppercase tracking-[0.16em] text-faint">
                      their last message
                    </div>
                    <div className="mt-0.5 break-words text-sm font-medium leading-snug sm:text-base">
                      {result.partnerLine}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="mt-5 flex flex-wrap gap-2 text-[11px] font-semibold text-ink/70">
              {result.points !== 0 && (
                <span className="rounded-full bg-surface/70 px-3 py-1 tabular-nums">
                  {result.points > 0 ? "+" : ""}
                  {result.points} pts
                </span>
              )}
              {result.streak > 0 && (
                <span className="rounded-full bg-surface/70 px-3 py-1 tabular-nums">streak {result.streak}</span>
              )}
              {result.ratingDelta !== 0 && (
                <span className="rounded-full bg-surface/70 px-3 py-1 tabular-nums">
                  rating {result.ratingDelta > 0 ? "+" : ""}
                  {result.ratingDelta}
                </span>
              )}
              {result.accuracy !== undefined && (
                <span className="rounded-full bg-surface/70 px-3 py-1 tabular-nums">{result.accuracy}% accuracy</span>
              )}
            </div>
          </div>

          <div className="flex justify-center sm:justify-end">
            {isAi ? (
              <AiCharacter mood={correct ? "happy" : "surprised"} className="h-36 w-36 sm:h-52 sm:w-52" animated={false} />
            ) : (
              <HumanCharacter mood={correct ? "happy" : "surprised"} className="h-36 w-36 sm:h-52 sm:w-52" animated={false} />
            )}
          </div>
        </div>
      </section>

      <section className="mt-10 text-center sm:mt-12">
        <h2 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">Think you can tell?</h2>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-muted sm:text-base">
          60 seconds. One anonymous stranger. They might be a real person, or they might be an AI that texts like one.
          You only find out after you guess.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <ButtonLink href="/play?ref=share" size="lg" className="group">
            Play 60 seconds
            <ArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" />
          </ButtonLink>
          <ButtonLink href="/leaderboard" variant="outline" size="lg">
            <Trophy size={16} />
            Leaderboard
          </ButtonLink>
        </div>
        <p className="mt-4 text-[11px] text-faint">Free · no account · 18+ · some strangers are AI</p>
      </section>
    </div>
  );
}

function GenericChallenge() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-5 py-14 text-center sm:py-20" data-share-result="generic">
      <div className="flex items-end justify-center gap-1">
        <HumanCharacter mood="curious" className="h-20 w-20 sm:h-24 sm:w-24" animated={false} />
        <span className="mb-8 font-display text-xl font-bold text-muted">?</span>
        <AiCharacter mood="happy" className="h-20 w-20 sm:h-24 sm:w-24" animated={false} />
      </div>
      <h1 className="mt-6 max-w-xl font-display text-4xl font-bold leading-[0.98] tracking-tight sm:text-6xl">
        Someone thinks you can&apos;t tell who&apos;s real.
      </h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-muted sm:text-base">
        60 seconds with one anonymous stranger. Then guess: human or AI? Free to play, no account needed.
      </p>
      <ButtonLink href="/play?ref=share" size="lg" className="group mt-8">
        Play 60 seconds
        <ArrowRight size={18} className="transition-transform group-hover:translate-x-0.5" />
      </ButtonLink>
      <p className="mt-4 text-[11px] text-faint">18+ · some strangers are AI</p>
    </div>
  );
}
