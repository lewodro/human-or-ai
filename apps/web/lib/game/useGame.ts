"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Guess, LatencyPlan, RevealPayload } from "@hoa/shared";
import type {
  GameApi,
  GameStatus,
  QueuedSend,
  ResumeResponse,
  StartResponse,
  UiMessage,
} from "./types";

const MATCH_KEY = "hoa:match";
const DRAFT_KEY = "hoa:draft";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const uid = () => globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2);

export function useGame(): GameApi {
  const [status, setStatus] = useState<GameStatus>("idle");
  const [match, setMatch] = useState<StartResponse | ResumeResponse | null>(null);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [typing, setTyping] = useState(false);
  const [remainingMs, setRemainingMs] = useState(90_000);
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
  const busyRef = useRef(false);
  const queueRef = useRef<QueuedSend[]>([]);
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
  }, []);

  // Resume a round after refresh/backgrounding.
  useEffect(() => {
    let cancelled = false;
    const saved = sessionStorage.getItem(MATCH_KEY);
    if (!saved) return;
    (async () => {
      try {
        const res = await fetch(`/api/game/${saved}/state`);
        if (!res.ok) {
          sessionStorage.removeItem(MATCH_KEY);
          return;
        }
        const data = (await res.json()) as ResumeResponse;
        if (cancelled || !mountedRef.current) return;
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

  const markMessage = useCallback((id: string, status: UiMessage["status"]) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
  }, []);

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
      if (busyRef.current) {
        queueRef.current.push(item);
        return;
      }
      await requestReply(item);
    },
    [requestReply, setDraft],
  );

  const retry = useCallback(
    async (uiId: string): Promise<void> => {
      const message = messages.find((m) => m.id === uiId && m.status === "failed");
      if (!message || !message.clientId || busyRef.current) return;
      markMessage(uiId, "sending");
      await requestReply({ text: message.text, clientId: message.clientId, uiId });
    },
    [markMessage, messages, requestReply],
  );

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    queueRef.current = [];
    busyRef.current = false;
    setTyping(false);
    sessionStorage.removeItem(MATCH_KEY);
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
    sessionStorage.removeItem(MATCH_KEY);
    go("searching");

    const t0 = Date.now();
    try {
      const res = await fetch("/api/game/start", { method: "POST" });
      const data = (await res.json()) as StartResponse & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not start a round");
      await sleep(Math.max(0, 800 + Math.random() * 700 - (Date.now() - t0)));
      if (cancelledRef.current || !mountedRef.current) return;

      matchRef.current = data;
      setMatch(data);
      setRating(data.rating);
      setStreak(data.streak);
      sessionStorage.setItem(MATCH_KEY, data.matchId);
      setMessages([
        {
          id: "system-connected",
          side: "system",
          text: "Connected to an anonymous stranger. 90 seconds.",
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something broke.");
      go("error");
    }
  }, [appendPartner, go, planFor, setDraft]);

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
