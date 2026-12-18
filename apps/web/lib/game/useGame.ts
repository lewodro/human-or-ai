"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ROUND_MS, type Guess, type LatencyPlan, type RevealPayload } from "@hoa/shared";
import type {
  GameApi,
  GameStatus,
  QueueJoinResponse,
  QueuePollResponse,
  QueuedSend,
  ResumeResponse,
  StartResponse,
  UiMessage,
} from "./types";

const MATCH_KEY = "hoa:match";
const LIVE_KEY = "hoa:live";
const DRAFT_KEY = "hoa:draft";
const POLL_MS = 600;
const QUEUE_POLL_MS = 350;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const uid = () => globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);

export function useGame(): GameApi {
  const [status, setStatus] = useState<GameStatus>("idle");
  const [match, setMatch] = useState<StartResponse | ResumeResponse | null>(null);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [typing, setTyping] = useState(false);
  const [remainingMs, setRemainingMs] = useState(ROUND_MS);
  const [reveal, setReveal] = useState<RevealPayload | null>(null);
  const [guess, setGuess] = useState<Guess | null>(null);
  const [confidence, setConfidence] = useState(70);
  const [rating, setRating] = useState(1000);
  const [streak, setStreak] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reported, setReported] = useState(false);
  const [draft, setDraftState] = useState("");

  const statusRef = useRef<GameStatus>("idle");
  const matchRef = useRef<StartResponse | ResumeResponse | null>(null);
  const liveRef = useRef(false);
  const busyRef = useRef(false);
  const queueRef = useRef<QueuedSend[]>([]);
  const queueTicketRef = useRef<string | null>(null);
  const lastTypingPingRef = useRef(0);
  const mountedRef = useRef(true);
  const cancelledRef = useRef(false);

  const go = useCallback((next: GameStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const draft = sessionStorage.getItem(DRAFT_KEY);
    if (draft) setDraftState(draft);
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const setDraft = useCallback((value: string) => {
    setDraftState(value);
    try {
      sessionStorage.setItem(DRAFT_KEY, value);
    } catch {
      /* storage may be unavailable */
    }
    const current = matchRef.current;
    if (
      value.trim() &&
      liveRef.current &&
      current &&
      statusRef.current === "conversation" &&
      Date.now() - lastTypingPingRef.current > 1400
    ) {
      lastTypingPingRef.current = Date.now();
      void fetch(`/api/game/${current.matchId}/typing`, { method: "POST" }).catch(() => undefined);
    }
  }, []);

  // Resume a round after refresh/backgrounding.
  useEffect(() => {
    let cancelled = false;
    const saved = sessionStorage.getItem(MATCH_KEY);
    if (!saved) return;
    const wasLive = sessionStorage.getItem(LIVE_KEY) === saved;
    (async () => {
      try {
        const res = await fetch(`/api/game/${saved}/state`);
        if (!res.ok) {
          sessionStorage.removeItem(MATCH_KEY);
          sessionStorage.removeItem(LIVE_KEY);
          return;
        }
        const data = (await res.json()) as ResumeResponse;
        if (cancelled || !mountedRef.current) return;
        liveRef.current = wasLive;
        matchRef.current = data;
        setMatch(data);
        setRating(data.rating);
        setStreak(data.streak);
        setMessages(
          data.messages.map((m) => ({ id: m.id, side: m.side, text: m.text, at: m.at, status: "sent" })),
        );
        setRemainingMs(Math.max(0, data.endsAt - Date.now()));
        if (data.reveal) {
          setReveal(data.reveal);
          setGuess(data.reveal.guess);
          setConfidence(data.reveal.confidence);
          go("revealed");
        } else if (data.voted || data.abandoned || Date.now() >= data.endsAt) {
          go("guessing");
        } else {
          setTyping(Boolean(data.partnerTyping));
          go("conversation");
        }
      } catch {
        /* offline: keep the saved id for the next load */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [go]);

  // Authoritative countdown from the server's endsAt.
  useEffect(() => {
    if (!match || status === "revealed" || status === "idle") return;
    const tick = () => {
      const left = Math.max(0, match.endsAt - Date.now());
      setRemainingMs(left);
      if (left <= 0 && (statusRef.current === "conversation" || statusRef.current === "searching")) {
        queueRef.current = [];
        setTyping(false);
        go("guessing");
      }
    };
    tick();
    const timer = setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [match, status, go]);

  // Live human match: poll the shared log + partner typing state.
  useEffect(() => {
    if (status !== "conversation" || !match || !liveRef.current) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const tick = async () => {
      if (stopped) return;
      const current = matchRef.current;
      if (!current || !liveRef.current) return;
      try {
        const res = await fetch(`/api/game/${current.matchId}/state`);
        if (res.ok && !stopped) {
          const data = (await res.json()) as ResumeResponse;
          if (stopped) return;
          setTyping(Boolean(data.partnerTyping));
          setMessages((prev) => {
            const seen = new Set(prev.map((m) => m.id));
            const incoming = data.messages.filter((m) => m.side === "partner" && !seen.has(m.id));
            if (incoming.length === 0) return prev;
            return [
              ...prev,
              ...incoming.map((m) => ({
                id: m.id,
                side: m.side,
                text: m.text,
                at: m.at,
                status: "sent" as const,
              })),
            ];
          });
          if (data.reveal) {
            setReveal(data.reveal);
            setGuess(data.reveal.guess);
            setConfidence(data.reveal.confidence);
            setRating(data.reveal.ratingAfter);
            setStreak(data.reveal.streak);
            setTyping(false);
            go("revealed");
            return;
          }
          if (data.abandoned || data.voted || Date.now() >= data.endsAt) {
            setTyping(false);
            if (statusRef.current === "conversation") go("guessing");
            return;
          }
        }
      } catch {
        /* keep polling */
      }
      if (!stopped && mountedRef.current) timer = setTimeout(tick, POLL_MS);
    };
    timer = setTimeout(tick, POLL_MS);
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [status, match, go]);

  const appendPartner = useCallback((text: string) => {
    setMessages((prev) => [...prev, { id: uid(), side: "partner", text, at: Date.now(), status: "sent" }]);
  }, []);

  const planFor = useCallback(async (plan: LatencyPlan): Promise<boolean> => {
    setTyping(false);
    if (plan.beforeMs > 0) await sleep(plan.beforeMs);
    for (const segment of plan.segments) {
      if (!mountedRef.current || statusRef.current !== "conversation") {
        setTyping(false);
        return false;
      }
      setTyping(segment.typing);
      await sleep(segment.durationMs);
    }
    setTyping(false);
    return mountedRef.current && statusRef.current === "conversation";
  }, []);

  const markMessage = useCallback((id: string, next: UiMessage["status"]) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, status: next } : m)));
  }, []);

  const enterMatch = useCallback(
    async (data: StartResponse, live: boolean): Promise<void> => {
      liveRef.current = live;
      matchRef.current = data;
      setMatch(data);
      setRating(data.rating);
      setStreak(data.streak);
      try {
        sessionStorage.setItem(MATCH_KEY, data.matchId);
        if (live) sessionStorage.setItem(LIVE_KEY, data.matchId);
        else sessionStorage.removeItem(LIVE_KEY);
      } catch {
        /* storage may be unavailable */
      }
      setTyping(false);
      setMessages([
        {
          id: "system-connected",
          side: "system",
          text: `Connected to an anonymous stranger. ${Math.round((data.durationMs || ROUND_MS) / 1000)} seconds.`,
          at: Date.now(),
        },
      ]);
      setRemainingMs(Math.max(0, data.endsAt - Date.now()));
      go("conversation");

      for (const message of data.opening) {
        const stillChatting = await planFor(message.latency);
        if (!stillChatting) break;
        appendPartner(message.text);
      }
    },
    [appendPartner, go, planFor],
  );

  const requestReply = useCallback(
    async (item: QueuedSend): Promise<void> => {
      const current = matchRef.current;
      if (!current) return;
      busyRef.current = true;
      try {
        const res = await fetch(`/api/game/${current.matchId}/message`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: item.text, clientId: item.clientId }),
        });
        if (res.status === 409) {
          markMessage(item.uiId, "sent");
          go("guessing");
          return;
        }
        const data = (await res.json()) as {
          messages?: { text: string; latency: LatencyPlan }[];
          error?: string;
        };
        if (!res.ok) {
          markMessage(item.uiId, "failed");
          setError(data.error ?? "The stranger stopped responding.");
          return;
        }
        markMessage(item.uiId, "sent");
        for (const message of data.messages ?? []) {
          const stillChatting = await planFor(message.latency);
          if (!stillChatting) break;
          appendPartner(message.text);
        }
      } catch {
        markMessage(item.uiId, "failed");
        setError("Network hiccup. Tap your message to retry.");
      } finally {
        busyRef.current = false;
        const next = queueRef.current.shift();
        if (next && statusRef.current === "conversation") void requestReply(next);
      }
    },
    [appendPartner, go, markMessage, planFor],
  );

  const sendLive = useCallback(
    async (item: QueuedSend): Promise<void> => {
      const current = matchRef.current;
      if (!current) return;
      try {
        const res = await fetch(`/api/game/${current.matchId}/message`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: item.text, clientId: item.clientId }),
        });
        if (res.status === 409) {
          markMessage(item.uiId, "sent");
          go("guessing");
          return;
        }
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          markMessage(item.uiId, "failed");
          setError(data.error ?? "The stranger stopped responding.");
          return;
        }
        markMessage(item.uiId, "sent");
      } catch {
        markMessage(item.uiId, "failed");
        setError("Network hiccup. Tap your message to retry.");
      }
    },
    [go, markMessage],
  );

  const send = useCallback(
    async (raw: string): Promise<void> => {
      const text = raw.trim();
      if (!text || statusRef.current !== "conversation" || !matchRef.current) return;
      const clientId = uid();
      const uiId = `local_${clientId}`;
      setMessages((prev) => [
        ...prev,
        { id: uiId, side: "player", text, at: Date.now(), status: "sending", clientId },
      ]);
      setDraft("");
      const item: QueuedSend = { text, clientId, uiId };
      if (liveRef.current) {
        await sendLive(item);
        return;
      }
      if (busyRef.current) {
        queueRef.current.push(item);
        return;
      }
      await requestReply(item);
    },
    [requestReply, sendLive, setDraft],
  );

  const retry = useCallback(
    async (uiId: string): Promise<void> => {
      const message = messages.find((m) => m.id === uiId && m.status === "failed");
      if (!message || !message.clientId) return;
      if (!liveRef.current && busyRef.current) return;
      markMessage(uiId, "sending");
      const item: QueuedSend = { text: message.text, clientId: message.clientId, uiId };
      if (liveRef.current) await sendLive(item);
      else await requestReply(item);
    },
    [markMessage, messages, requestReply, sendLive],
  );

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    queueRef.current = [];
    busyRef.current = false;
    liveRef.current = false;
    setTyping(false);
    const ticket = queueTicketRef.current;
    queueTicketRef.current = null;
    if (ticket) {
      void fetch("/api/match/queue", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "leave", ticket }),
      }).catch(() => undefined);
    }
    sessionStorage.removeItem(MATCH_KEY);
    sessionStorage.removeItem(LIVE_KEY);
    go("idle");
  }, [go]);

  const start = useCallback(async (): Promise<void> => {
    cancelledRef.current = false;
    setError(null);
    setReveal(null);
    setMessages([]);
    setGuess(null);
    setConfidence(70);
    setTyping(false);
    setReported(false);
    setDraft("");
    queueRef.current = [];
    busyRef.current = false;
    liveRef.current = false;
    queueTicketRef.current = null;
    sessionStorage.removeItem(MATCH_KEY);
    sessionStorage.removeItem(LIVE_KEY);
    go("searching");

    const t0 = Date.now();

    const launchBot = async (): Promise<void> => {
      const res = await fetch("/api/game/start", { method: "POST" });
      const data = (await res.json()) as StartResponse & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not start a round");
      await sleep(Math.max(0, 700 + Math.random() * 500 - (Date.now() - t0)));
      if (cancelledRef.current || !mountedRef.current) return;
      await enterMatch(data, false);
    };

    try {
      let matched: StartResponse | null = null;
      try {
        const res = await fetch("/api/match/queue", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action: "join" }),
        });
        if (res.ok) {
          const data = (await res.json()) as QueueJoinResponse;
          if (data.status === "matched") {
            matched = data;
          } else if (data.status === "waiting") {
            queueTicketRef.current = data.ticket;
            const deadline = Date.now() + Math.max(0, data.waitMs) + 300;
            let waitMs = data.waitMs;
            while (!cancelledRef.current && mountedRef.current && waitMs > 0 && Date.now() < deadline) {
              await sleep(Math.min(QUEUE_POLL_MS, Math.max(30, deadline - Date.now())));
              if (cancelledRef.current || !mountedRef.current) return;
              const poll = await fetch(`/api/match/queue?ticket=${encodeURIComponent(data.ticket)}`);
              if (!poll.ok) break;
              const result = (await poll.json()) as QueuePollResponse;
              if (result.status === "matched") {
                matched = result;
                break;
              }
              if (result.status === "timeout") break;
              waitMs = result.waitMs;
            }
            queueTicketRef.current = null;
          }
        }
      } catch {
        /* queue unreachable → fall back to a bot round */
      }

      if (cancelledRef.current || !mountedRef.current) return;
      if (matched) {
        // Let the matchmaking screen breathe for a beat before the chat opens.
        await sleep(Math.max(0, 450 - (Date.now() - t0)));
        if (cancelledRef.current || !mountedRef.current) return;
        await enterMatch(matched, true);
      } else {
        await launchBot();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something broke.");
      go("error");
    }
  }, [enterMatch, go, setDraft]);

  const endChat = useCallback(() => {
    queueRef.current = [];
    setTyping(false);
    go("guessing");
  }, [go]);

  const submitVote = useCallback(async (): Promise<void> => {
    const current = matchRef.current;
    if (!current || !guess || submitting) return;
    setSubmitting(true);
    setError(null);
    go("submitting");
    try {
      const res = await fetch(`/api/game/${current.matchId}/vote`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ guess, confidence }),
      });
      const data = (await res.json()) as RevealPayload & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not record your guess.");
      setReveal(data);
      setRating(data.ratingAfter);
      setStreak(data.streak);
      go("revealed");
      const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
      window.scrollTo({ top: 0, left: 0, behavior: reduceMotion ? "auto" : "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record your guess.");
      go("guessing");
    } finally {
      setSubmitting(false);
    }
  }, [confidence, go, guess, submitting]);

  const playAgain = useCallback(async (): Promise<void> => {
    sessionStorage.removeItem(MATCH_KEY);
    sessionStorage.removeItem(LIVE_KEY);
    await start();
  }, [start]);

  const report = useCallback(async (reason: string): Promise<void> => {
    const current = matchRef.current;
    if (!current) return;
    try {
      await fetch("/api/report", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ matchId: current.matchId, reason }),
      });
      setReported(true);
    } catch {
      setError("Could not send the report.");
    }
  }, []);

  return {
    status,
    match,
    messages,
    typing,
    remainingMs,
    reveal,
    guess,
    confidence,
    rating,
    streak,
    submitting,
    error,
    reported,
    draft,
    setDraft,
    setGuess,
    setConfidence,
    start,
    cancel,
    send,
    retry,
    endChat,
    submitVote,
    playAgain,
    report,
    dismissError: () => setError(null),
    planFor,
  };
}
