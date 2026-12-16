"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { LatencyPlan, RevealPayload, TurnMessage } from "@hoa/shared";
import { ShareCard } from "./ShareCard";
import { TypingDots } from "./TypingDots";

type Phase = "idle" | "matching" | "chat" | "vote" | "reveal";

interface StartResponse {
  matchId: string;
  startedAt: number;
  endsAt: number;
  durationMs: number;
  opening: TurnMessage[];
  rating: number;
  streak: number;
}

interface Msg {
  id: string;
  side: "player" | "partner" | "system";
  text: string;
  at: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const uid = () => globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);
const DURATION = 90;

function formatTime(seconds: number): string {
  const s = Math.max(0, seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function multiplierFor(streak: number): number {
  return 1 + Math.min(Math.max(streak, 0), 5) * 0.1;
}

export function GameClient() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [match, setMatch] = useState<StartResponse | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [remaining, setRemaining] = useState(DURATION);
  const [guess, setGuess] = useState<"human" | "ai" | null>(null);
  const [confidence, setConfidence] = useState(70);
  const [reveal, setReveal] = useState<RevealPayload | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reported, setReported] = useState(false);

  const phaseRef = useRef<Phase>("idle");
  const matchRef = useRef<StartResponse | null>(null);
  const busyRef = useRef(false);
  const queueRef = useRef<string[]>([]);
  const aliveRef = useRef(true);
  const endRef = useRef<HTMLDivElement>(null);

  const goPhase = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, typing]);

  useEffect(() => {
    if (!match) return;
    const tick = () => {
      const left = Math.max(0, match.endsAt - Date.now());
      setRemaining(Math.ceil(left / 1000));
      if (left <= 0 && phaseRef.current === "chat") {
        queueRef.current = [];
        setTyping(false);
        goPhase("vote");
      }
    };
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [match, goPhase]);

  function append(side: Msg["side"], text: string) {
    setMessages((prev) => [...prev, { id: uid(), side, text, at: Date.now() }]);
  }

  async function playPlan(plan: LatencyPlan): Promise<boolean> {
    setTyping(false);
    if (plan.beforeMs > 0) await sleep(plan.beforeMs);
    for (const segment of plan.segments) {
      if (!aliveRef.current || phaseRef.current !== "chat") {
        setTyping(false);
        return false;
      }
      setTyping(segment.typing);
      await sleep(segment.durationMs);
    }
    setTyping(false);
    return aliveRef.current && phaseRef.current === "chat";
  }

  async function requestReply(text: string): Promise<void> {
    if (!matchRef.current) return;
    busyRef.current = true;
    try {
      const res = await fetch(`/api/game/${matchRef.current.matchId}/message`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (res.status === 409) {
        goPhase("vote");
        return;
      }
      const data = (await res.json()) as { messages?: TurnMessage[]; error?: string };
      if (!res.ok) {
        setError(data.error ?? "the stranger stopped responding");
        return;
      }
      for (const message of data.messages ?? []) {
        const stillChatting = await playPlan(message.latency);
        if (!stillChatting) break;
        append("partner", message.text);
      }
    } catch {
      setError("network hiccup. try sending again.");
    } finally {
      busyRef.current = false;
      const next = queueRef.current.shift();
      if (next && phaseRef.current === "chat") void requestReply(next);
    }
  }

  async function startGame() {
    setError(null);
    setReveal(null);
    setMessages([]);
    setGuess(null);
    setConfidence(70);
    setRemaining(DURATION);
    setTyping(false);
    setReported(false);
    setReportOpen(false);
    queueRef.current = [];
    busyRef.current = false;
    goPhase("matching");

    const t0 = Date.now();
    try {
      const res = await fetch("/api/game/start", { method: "POST" });
      const data = (await res.json()) as StartResponse & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "could not start a round");

      // A small matching delay so instant matches don't feel synthetic.
      await sleep(Math.max(0, 900 + Math.random() * 900 - (Date.now() - t0)));

      matchRef.current = data;
      setMatch(data);
      setRemaining(Math.ceil((data.endsAt - Date.now()) / 1000));
      setMessages([{ id: uid(), side: "system", text: "anonymous stranger connected · 90 seconds", at: Date.now() }]);
      goPhase("chat");

      for (const message of data.opening) {
        const stillChatting = await playPlan(message.latency);
        if (!stillChatting) break;
        append("partner", message.text);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "something broke");
      goPhase("idle");
    }
  }

  function send(event?: React.FormEvent) {
    event?.preventDefault();
    const text = input.trim();
    if (!text || phaseRef.current !== "chat") return;
    setInput("");
    append("player", text);
    if (busyRef.current) {
      queueRef.current.push(text);
      return;
    }
    void requestReply(text);
  }

  function endEarly() {
    queueRef.current = [];
    setTyping(false);
    goPhase("vote");
  }

  async function submitVote() {
    if (!match || !guess || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/game/${match.matchId}/vote`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ guess, confidence }),
      });
      const data = (await res.json()) as RevealPayload & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "could not record your vote");
      setReveal(data);
      goPhase("reveal");
    } catch (err) {
      setError(err instanceof Error ? err.message : "vote failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function report(reason: string) {
    if (!match) return;
    setReportOpen(false);
    try {
      await fetch("/api/report", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ matchId: match.matchId, reason }),
      });
      setReported(true);
    } catch {
      setError("could not send the report");
    }
  }

  const multiplier = multiplierFor(match?.streak ?? 0);
  const correctPreview = Math.round(100 * (confidence / 100) * multiplier);
  const wrongPreview = Math.round(-50 * (confidence / 100) * multiplier);

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">{error}</div>
      )}

      {phase === "idle" && (
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <div className="panel flex min-h-[420px] flex-col items-center justify-center p-8 text-center">
            <div className="label mb-3">ready</div>
            <h2 className="text-3xl font-bold tracking-tight">talk to a stranger</h2>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">
              90 seconds of free chat. Then you decide: human or AI? Confidence is your bet.
            </p>
            <button className="btn btn-primary mt-7 px-8 py-3 text-base" onClick={startGame}>
              ▶ start round
            </button>
            <p className="mt-3 text-[10px] text-muted">anonymous · no signup · one active round per session</p>
          </div>
          <div className="panel p-5">
            <div className="label mb-3">scoring</div>
            <ul className="space-y-3 text-xs text-muted">
              <li className="flex justify-between gap-3">
                <span>correct read</span>
                <span className="text-neon">+100 × confidence</span>
              </li>
              <li className="flex justify-between gap-3">
                <span>wrong read</span>
                <span className="text-danger">−50 × confidence</span>
              </li>
              <li className="flex justify-between gap-3">
                <span>streak</span>
                <span className="text-amber">+10% per win (max +50%)</span>
              </li>
              <li className="flex justify-between gap-3">
                <span>rating</span>
                <span className="text-fg">elo vs the persona</span>
              </li>
            </ul>
            <div className="mt-5 border-t border-line pt-4 text-[11px] leading-relaxed text-muted">
              Harder personas appear as your accuracy rises. The target is a 55–65% win rate, not a guaranteed win.
            </div>
          </div>
        </div>
      )}

      {phase === "matching" && (
        <div className="panel flex min-h-[420px] flex-col items-center justify-center gap-3 p-8 text-center">
          <div className="text-lg text-neon">●</div>
          <div className="text-sm">matching you with a stranger…</div>
          <div className="text-[11px] text-muted">this can take a few seconds</div>
          <div className="mt-2 h-1 w-48 overflow-hidden rounded bg-line">
            <div className="timer-sweep h-1 w-1/3 rounded bg-neon" />
          </div>
        </div>
      )}

      {(phase === "chat" || phase === "vote") && (
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <div className="panel flex h-[540px] flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="h-2 w-2 rounded-full bg-violet" />
                <span>stranger</span>
                <span className="chip">anonymous</span>
              </div>
              <div className="flex items-center gap-3">
                <span className={`text-xs tabular-nums ${remaining <= 15 ? "text-danger" : "text-muted"}`}>
                  {formatTime(remaining)}
                </span>
                <button
                  className="text-xs text-muted hover:text-danger"
                  onClick={() => setReportOpen((v) => !v)}
                  aria-label="report"
                >
                  ⚑
                </button>
              </div>
            </div>

            {reportOpen && (
              <div className="flex flex-wrap items-center gap-2 border-b border-line bg-ink/50 px-4 py-2 text-[11px]">
                {reported ? (
                  <span className="text-neon">reported. thanks.</span>
                ) : (
                  <>
                    <span className="text-muted">report:</span>
                    {["harassment", "sexual", "spam", "hate", "other"].map((reason) => (
                      <button
                        key={reason}
                        className="rounded border border-line px-2 py-0.5 text-muted hover:border-danger/50 hover:text-danger"
                        onClick={() => void report(reason)}
                      >
                        {reason}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {messages.map((message) =>
                message.side === "system" ? (
                  <div key={message.id} className="text-center text-[10px] uppercase tracking-wider text-muted/70">
                    {message.text}
                  </div>
                ) : (
                  <div
                    key={message.id}
                    className={`msg-in flex ${message.side === "player" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-lg border px-3 py-2 text-[13px] leading-relaxed ${
                        message.side === "player"
                          ? "border-neon/20 bg-neon/5 text-fg"
                          : "border-line bg-ink/60 text-fg"
                      }`}
                    >
                      {message.text}
                    </div>
                  </div>
                ),
              )}
              {typing && (
                <div className="msg-in flex items-center gap-2 text-xs text-muted">
                  <span className="text-violet">stranger</span>
                  <TypingDots />
                </div>
              )}
              <div ref={endRef} />
            </div>

            <form onSubmit={send} className="border-t border-line p-3">
              <div className="flex gap-2">
                <input
                  className="input"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  maxLength={280}
                  placeholder={phase === "chat" ? "type something…" : "time's up"}
                  disabled={phase !== "chat"}
                  autoFocus
                />
                <button className="btn btn-primary px-4" disabled={phase !== "chat" || !input.trim()}>
                  send
                </button>
              </div>
              <div className="mt-1.5 flex justify-between text-[10px] text-muted">
                <span>{phase === "chat" ? "enter to send · 280 max" : "chat closed"}</span>
                <span>{input.length}/280</span>
              </div>
            </form>
          </div>

          <aside>
            {phase === "chat" ? (
              <div className="panel space-y-5 p-5">
                <div>
                  <div className="label mb-1">time left</div>
                  <div className={`text-5xl font-bold tabular-nums ${remaining <= 15 ? "text-danger" : "text-fg"}`}>
                    {formatTime(remaining)}
                  </div>
                  <div className="mt-3 h-1 overflow-hidden rounded bg-line">
                    <div
                      className={`h-1 rounded transition-all duration-300 ${remaining <= 15 ? "bg-danger" : "bg-neon"}`}
                      style={{ width: `${(remaining / DURATION) * 100}%` }}
                    />
                  </div>
                </div>
                <div className="space-y-2 text-[11px] leading-relaxed text-muted">
                  <p>
                    <span className="text-fg">some partners are AI.</span> Some are people. You won&apos;t be told which
                    until you vote.
                  </p>
                  <p>Typing indicators are shown for both sides. Response speed is not a guarantee of anything.</p>
                </div>
                <button className="btn btn-ghost w-full text-xs" onClick={endEarly}>
                  end chat → make the call
                </button>
                <div className="border-t border-line pt-3 text-[10px] text-muted">
                  streak <span className="text-amber">{match?.streak ?? 0}</span> · rating{" "}
                  <span className="text-fg">{match?.rating ?? 1000}</span>
                </div>
              </div>
            ) : (
              <div className="panel p-5">
                <div className="label mb-1">time&apos;s up</div>
                <h2 className="text-xl font-semibold tracking-tight">Human or AI?</h2>
                <p className="mt-1 text-[11px] text-muted">Pick one, then set how sure you are.</p>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    className={`rounded-lg border px-3 py-4 text-sm transition ${
                      guess === "human"
                        ? "border-amber/60 bg-amber/10 text-amber"
                        : "border-line text-muted hover:border-muted hover:text-fg"
                    }`}
                    onClick={() => setGuess("human")}
                  >
                    <div className="text-lg">☺</div>
                    human
                  </button>
                  <button
                    className={`rounded-lg border px-3 py-4 text-sm transition ${
                      guess === "ai"
                        ? "border-neon/60 bg-neon/10 text-neon"
                        : "border-line text-muted hover:border-muted hover:text-fg"
                    }`}
                    onClick={() => setGuess("ai")}
                  >
                    <div className="text-lg">▚</div>
                    ai
                  </button>
                </div>

                <div className="mt-5">
                  <div className="mb-2 flex items-baseline justify-between">
                    <span className="label">confidence</span>
                    <span className="text-lg font-semibold text-fg">{confidence}%</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={100}
                    step={1}
                    value={confidence}
                    onChange={(e) => setConfidence(Number(e.target.value))}
                    className="w-full"
                    style={{ "--fill": `${((confidence - 50) / 50) * 100}%` } as React.CSSProperties}
                  />
                  <div className="mt-1 flex justify-between text-[10px] text-muted">
                    <span>coin flip</span>
                    <span>certain</span>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 text-center text-[11px]">
                  <div className="rounded border border-neon/20 bg-neon/5 p-2">
                    <div className="text-muted">if right</div>
                    <div className="text-neon">+{correctPreview}</div>
                  </div>
                  <div className="rounded border border-danger/20 bg-danger/5 p-2">
                    <div className="text-muted">if wrong</div>
                    <div className="text-danger">{wrongPreview}</div>
                  </div>
                </div>

                <button
                  className="btn btn-primary mt-4 w-full"
                  disabled={!guess || submitting}
                  onClick={() => void submitVote()}
                >
                  {submitting ? "locking in…" : "lock in →"}
                </button>
                <div className="mt-2 text-center text-[10px] text-muted">
                  streak multiplier ×{multiplier.toFixed(1)}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {phase === "reveal" && reveal && (
        <div className="space-y-4">
          <div className="panel overflow-hidden">
            <div
              className={`border-b px-5 py-4 ${
                reveal.correct ? "border-neon/30 bg-neon/5" : "border-danger/30 bg-danger/5"
              }`}
            >
              <div className="label mb-1">the reveal</div>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="text-2xl font-semibold tracking-tight">
                  {reveal.truth === "bot" ? "They were an AI." : "They were human."}
                </h2>
                <span className={`text-sm ${reveal.correct ? "text-neon" : "text-danger"}`}>
                  {reveal.correct ? "you called it." : "you got fooled."}
                </span>
              </div>
            </div>

            <div className="grid gap-6 p-5 md:grid-cols-2">
              <div className="space-y-4">
                {reveal.persona ? (
                  <div className="rounded-md border border-line bg-ink/50 p-4">
                    <div className="label mb-2">your partner</div>
                    <div className="text-sm">
                      AI persona · <span className="text-neon">{reveal.persona.archetype}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-muted">
                      {reveal.persona.age} · {reveal.persona.job} · {reveal.persona.country} · mood:{" "}
                      {reveal.persona.mood}
                    </div>
                    <div className="mt-2">
                      <span className="chip">difficulty: {reveal.persona.difficulty}</span>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-md border border-line bg-ink/50 p-4">
                    <div className="label mb-2">your partner</div>
                    <div className="text-sm">A human player, matched from the queue.</div>
                  </div>
                )}

                <div className="rounded-md border border-line p-4 text-xs">
                  <div className="label mb-3">score</div>
                  <Row label="points" value={`${reveal.points >= 0 ? "+" : ""}${reveal.points}`} accent={reveal.points >= 0 ? "text-neon" : "text-danger"} />
                  <Row label="confidence" value={`${reveal.confidence}%`} />
                  <Row label="streak" value={`${reveal.streak} (×${reveal.streakMultiplier.toFixed(1)})`} />
                  <Row
                    label="rating"
                    value={`${reveal.ratingBefore} → ${reveal.ratingAfter} (${reveal.ratingDelta >= 0 ? "+" : ""}${reveal.ratingDelta})`}
                    accent={reveal.ratingDelta >= 0 ? "text-neon" : "text-danger"}
                  />
                </div>
              </div>

              <div>
                <div className="label mb-2">tells you could have spotted</div>
                <ul className="space-y-2">
                  {reveal.tells.map((tell) => (
                    <li key={tell.id} className="rounded-md border border-line p-3">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-fg">{tell.label}</span>
                        <span
                          className={`chip shrink-0 ${
                            tell.favors === "ai"
                              ? "border-neon/30 text-neon"
                              : tell.favors === "human"
                                ? "border-amber/30 text-amber"
                                : ""
                          }`}
                        >
                          {tell.favors}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-muted">{tell.detail}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <ShareCard reveal={reveal} />

          <div className="flex flex-wrap gap-3">
            <button className="btn btn-primary" onClick={() => void startGame()}>
              play again
            </button>
            <Link href="/leaderboard" className="btn btn-ghost">
              leaderboard
            </Link>
          </div>

          <details className="panel p-4 text-xs">
            <summary className="cursor-pointer text-muted">review transcript</summary>
            <div className="mt-3 space-y-2">
              {messages
                .filter((m) => m.side !== "system")
                .map((m) => (
                  <div key={m.id} className="flex gap-2">
                    <span className={`w-16 shrink-0 ${m.side === "player" ? "text-neon" : "text-violet"}`}>
                      {m.side === "player" ? "you" : "stranger"}
                    </span>
                    <span className="text-muted">{m.text}</span>
                  </div>
                ))}
            </div>
          </details>
        </div>
      )}
    </div>
  );
}

function Row({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line/60 py-1.5 last:border-0">
      <span className="text-muted">{label}</span>
      <span className={accent ?? "text-fg"}>{value}</span>
    </div>
  );
}
