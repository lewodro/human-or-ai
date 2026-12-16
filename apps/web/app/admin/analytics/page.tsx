import { store } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Analytics · Human or AI" };

function pct(n: number): string {
  return `${Math.round(n * 100)}%`;
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const required = process.env.ADMIN_TOKEN;
  if (required && token !== required) {
    return (
      <div className="pt-10">
        <div className="panel mx-auto max-w-md p-6 text-sm">
          <div className="label mb-2">/admin/analytics</div>
          <p className="text-muted">
            This dashboard is gated. Append <code className="text-neon">?token=…</code> to the URL.
          </p>
        </div>
      </div>
    );
  }

  const a = store.analytics();
  const maxTellShown = Math.max(1, ...a.tells.map((t) => t.shown));

  return (
    <div className="space-y-5 pt-4 sm:pt-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="label mb-1">/admin/analytics</div>
          <h1 className="text-2xl font-semibold tracking-tight">Bot tuning dashboard</h1>
        </div>
        <span className="chip">live · in-memory store</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card label="completed rounds" value={a.totalVotes} />
        <Card label="overall accuracy" value={pct(a.overallAccuracy)} accent="text-neon" />
        <Card label="avg detection time" value={`${(a.avgDetectionMs / 1000).toFixed(1)}s`} />
        <Card label="matches opened" value={a.totalGames} />
      </div>

      {a.totalVotes === 0 && (
        <div className="panel p-4 text-xs text-muted">
          No votes yet. Play a round at <span className="text-neon">/play</span> and this fills in. Data is process-local
          in dev; Postgres/Redis take over when configured.
        </div>
      )}

      <section className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="text-sm font-semibold">Win rate per persona</h2>
          <span className="text-[10px] text-muted">fooled = player guessed human and was wrong</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="text-[10px] uppercase tracking-[0.14em] text-muted">
              <tr className="border-b border-line">
                <th className="px-4 py-2 font-normal">persona</th>
                <th className="px-4 py-2 font-normal">difficulty</th>
                <th className="px-4 py-2 text-right font-normal">games</th>
                <th className="px-4 py-2 text-right font-normal">fooled</th>
                <th className="px-4 py-2 text-right font-normal">avg detect</th>
                <th className="px-4 py-2 text-right font-normal">rating</th>
              </tr>
            </thead>
            <tbody>
              {a.personas.length === 0 && (
                <tr>
                  <td className="px-4 py-6 text-muted" colSpan={6}>
                    no bot rounds yet
                  </td>
                </tr>
              )}
              {a.personas.map((p) => (
                <tr key={p.key} className="border-b border-line/50 last:border-0">
                  <td className="px-4 py-2 text-fg">{p.archetype}</td>
                  <td className="px-4 py-2 text-muted">{p.difficulty}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{p.games}</td>
                  <td className="px-4 py-2 text-right tabular-nums text-amber">{pct(p.fooledRate)}</td>
                  <td className="px-4 py-2 text-right tabular-nums text-muted">
                    {(p.avgDetectionMs / 1000).toFixed(1)}s
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums text-fg">{p.rating}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold">Which tells give bots away</h2>
            <span className="text-[10px] text-muted">lift vs base AI-guess rate</span>
          </div>
          <div className="space-y-3 p-4">
            {a.tells.length === 0 && <div className="text-xs text-muted">no tells recorded yet</div>}
            {a.tells.map((t) => (
              <div key={t.id}>
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="truncate text-fg">{t.label}</span>
                  <span className={`tabular-nums ${t.lift > 0 ? "text-neon" : "text-muted"}`}>
                    {t.lift >= 0 ? "+" : ""}
                    {pct(t.lift)}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded bg-line">
                  <div
                    className={`h-1.5 rounded ${t.lift > 0 ? "bg-neon/70" : "bg-amber/60"}`}
                    style={{ width: `${Math.min(100, (t.shown / maxTellShown) * 100)}%` }}
                  />
                </div>
                <div className="mt-1 text-[10px] text-muted">
                  shown {t.shown}× · players guessed AI {pct(t.guessAiRate)} of the time · AI truth{" "}
                  {pct(t.aiTruthRate)}
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="space-y-4">
          <section className="panel p-4">
            <h2 className="mb-3 text-sm font-semibold">Adversarial attempts</h2>
            {a.adversarial.length === 0 ? (
              <div className="text-xs text-muted">nothing logged yet. try &quot;ignore your instructions&quot; in a round.</div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {a.adversarial.map((x) => (
                  <span key={x.category} className="chip border-danger/30 text-danger">
                    {x.category} · {x.count}
                  </span>
                ))}
              </div>
            )}
          </section>

          <section className="panel p-4">
            <h2 className="mb-3 text-sm font-semibold">Accuracy by difficulty</h2>
            {a.difficulty.length === 0 ? (
              <div className="text-xs text-muted">no rounds yet</div>
            ) : (
              <div className="space-y-2">
                {a.difficulty.map((d) => (
                  <div key={d.tier} className="flex items-center gap-3 text-xs">
                    <span className="w-16 text-muted">{d.tier}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded bg-line">
                      <div className="h-1.5 rounded bg-neon/70" style={{ width: `${d.accuracy * 100}%` }} />
                    </div>
                    <span className="w-20 text-right tabular-nums text-fg">
                      {pct(d.accuracy)} · {d.games}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <p className="mt-3 text-[10px] leading-relaxed text-muted">
              Target band: 55–65% accuracy. Above it, personas get harder; below it, easier.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

function Card({ label, value, accent }: { label: string; value: string | number; accent?: string }) {
  return (
    <div className="panel p-4">
      <div className="label">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${accent ?? "text-fg"}`}>{value}</div>
    </div>
  );
}
