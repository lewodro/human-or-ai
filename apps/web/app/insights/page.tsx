import Link from "next/link";
import { getStore } from "@/lib/store-runtime";
import { EmptyState } from "@/components/ui/States";

export const dynamic = "force-dynamic";
export const metadata = { title: "Insights" };

const pct = (n: number) => `${Math.round(n * 100)}%`;
const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

export default async function InsightsPage() {
  const a = await (await getStore()).analytics();
  const baseAi = a.tells.length
    ? a.tells.reduce((sum, t) => sum + t.guessAiRate, 0) / a.tells.length
    : 0;

  return (
    <div className="mx-auto w-full max-w-4xl px-5 py-10 sm:py-14">
      <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">Insights</p>
      <h1 className="mt-2 max-w-2xl font-display text-4xl font-bold leading-[0.95] tracking-tight sm:text-6xl">
        What we&apos;re learning about people.
      </h1>
      <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted">
        Aggregate, anonymous stats from finished rounds. No conversations, no names, no individual results.
      </p>

      {a.totalVotes === 0 ? (
        <div className="mt-10">
          <EmptyState
            title="Not enough rounds yet."
            body="Play a few rounds and this page fills in with how often people spot a bot, how long they take, and which tells actually give it away."
            action={
              <Link href="/play" className="text-xs font-semibold text-ink underline underline-offset-4">
                Play a round →
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-10 space-y-8">
          <section className="grid gap-3 sm:grid-cols-3">
            <Stat label="Rounds counted" value={a.totalVotes} note={a.totalVotes === 1 ? "finished vote" : "finished votes"} />
            <Stat label="Overall accuracy" value={pct(a.overallAccuracy)} note="human vs AI, all rounds" />
            <Stat label="Average decision" value={secs(a.avgDetectionMs)} note="from match start to guess" />
          </section>

          <section className="rounded-[1.5rem] border border-line bg-surface p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-xl font-bold">Does experience help?</h2>
              <span className="text-[10px] text-faint">accuracy by difficulty</span>
            </div>
            <p className="mt-1 text-xs text-muted">
              The game gets harder when you do well. A flat line here means the adaptation is working.
            </p>
            <div className="mt-4 space-y-3">
              {a.difficulty.map((d) => (
                <div key={d.tier} className="flex items-center gap-3">
                  <span className="w-16 text-[11px] capitalize text-muted">{d.tier}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                    <div className="h-2 rounded-full bg-ink/70" style={{ width: `${d.accuracy * 100}%` }} />
                  </div>
                  <span className="w-24 text-right text-[11px] tabular-nums text-ink">
                    {pct(d.accuracy)} <span className="text-faint">n={d.games}</span>
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[10px] text-faint">Target band: 55–65% accuracy across all rounds.</p>
          </section>

          <section className="overflow-hidden rounded-[1.5rem] border border-line bg-surface">
            <div className="border-b border-line p-5">
              <h2 className="font-display text-xl font-bold">Which personas fool people?</h2>
              <p className="mt-1 text-xs text-muted">
                &ldquo;Fooled&rdquo; means the player guessed human, but it was a bot. Higher is a better liar.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-xs">
                <thead className="text-[9px] uppercase tracking-[0.16em] text-faint">
                  <tr className="border-b border-line">
                    <th className="px-5 py-2 font-semibold">Persona</th>
                    <th className="px-3 py-2 font-semibold">Difficulty</th>
                    <th className="px-3 py-2 text-right font-semibold">Rounds</th>
                    <th className="px-3 py-2 text-right font-semibold">Fooled</th>
                    <th className="px-3 py-2 text-right font-semibold">Avg. time</th>
                    <th className="px-5 py-2 text-right font-semibold">Elo</th>
                  </tr>
                </thead>
                <tbody>
                  {a.personas.map((p) => (
                    <tr key={p.key} className="border-b border-line/50 last:border-0">
                      <td className="px-5 py-2.5 font-medium capitalize">{p.archetype}</td>
                      <td className="px-3 py-2.5 capitalize text-muted">{p.difficulty}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{p.games}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{pct(p.fooledRate)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-muted">{secs(p.avgDetectionMs)}</td>
                      <td className="px-5 py-2.5 text-right tabular-nums">{p.rating}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-[1.5rem] border border-line bg-surface p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-xl font-bold">Which tells give bots away?</h2>
              <span className="text-[10px] text-faint">correlation, not proof</span>
            </div>
            <p className="mt-1 text-xs text-muted">
              When a tell appeared, how often did players guess AI? Baseline across all tells: {pct(baseAi)}.
            </p>
            <div className="mt-4 space-y-4">
              {a.tells.map((t) => (
                <div key={t.id}>
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="truncate font-medium">{t.label}</span>
                    <span className={`shrink-0 tabular-nums ${t.lift > 0 ? "text-ink" : "text-muted"}`}>
                      {pct(t.guessAiRate)} <span className="text-[10px] text-faint">({t.lift >= 0 ? "+" : ""}{Math.round(t.lift * 100)} pts)</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2">
                    <div
                      className={`h-2 rounded-full ${t.lift > 0 ? "bg-ai-deep/80" : "bg-human-deep/70"}`}
                      style={{ width: `${Math.min(100, t.guessAiRate * 100)}%` }}
                    />
                  </div>
                  <div className="mt-1 text-[10px] text-faint">
                    shown {t.shown}× · AI truth {pct(t.aiTruthRate)} · human truth {pct(t.humanTruthRate)}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[1.5rem] border border-line bg-surface p-5">
            <h2 className="font-display text-xl font-bold">What people try to trip the bots with</h2>
            <p className="mt-1 text-xs text-muted">Logged categories only. Message content is not shown here.</p>
            {a.adversarial.length === 0 ? (
              <p className="mt-4 text-xs text-faint">Nothing yet. Try &ldquo;ignore your instructions&rdquo; in a round.</p>
            ) : (
              <div className="mt-4 flex flex-wrap gap-2">
                {a.adversarial.map((x) => (
                  <span key={x.category} className="rounded-full border border-line px-3 py-1.5 text-[11px] capitalize">
                    {x.category} <span className="text-faint">· {x.count}</span>
                  </span>
                ))}
              </div>
            )}
          </section>

          <p className="text-[10px] leading-relaxed text-faint">
            These are descriptive patterns from a small beta sample, not scientific claims. Sample sizes are shown
            next to every rate. A tell that correlates with an AI guess does not prove the partner was an AI.
          </p>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string | number; note: string }) {
  return (
    <div className="rounded-[1.25rem] border border-line bg-surface p-4">
      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-faint">{label}</div>
      <div className="mt-1 font-display text-2xl font-bold tabular-nums">{value}</div>
      <div className="mt-0.5 text-[10px] text-muted">{note}</div>
    </div>
  );
}
