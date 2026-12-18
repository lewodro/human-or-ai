import type { Guess, LatencyPlan, RevealPayload, TurnMessage } from "@hoa/shared";

export type GameStatus =
  | "idle"
  | "searching"
  | "conversation"
  | "guessing"
  | "submitting"
  | "revealed"
  | "error";

export interface MatchInfo {
  matchId: string;
  startedAt: number;
  endsAt: number;
  durationMs: number;
}

export interface StartResponse extends MatchInfo {
  opening: TurnMessage[];
  rating: number;
  streak: number;
}

export interface QueueWaiting {
  status: "waiting";
  ticket: string;
  waitMs: number;
}

export type QueueMatched = StartResponse & { status: "matched" };
export type QueueJoinResponse = QueueMatched | QueueWaiting | { status: "timeout" };
export type QueuePollResponse = QueueMatched | QueueWaiting | { status: "timeout" };

export interface ResumeResponse extends MatchInfo {
  voted: boolean;
  reveal: RevealPayload | null;
  abandoned: boolean;
  /** true while the other human in a live match is typing */
  partnerTyping?: boolean;
  messages: { id: string; side: "player" | "partner"; text: string; at: number }[];
  rating: number;
  streak: number;
}

export interface UiMessage {
  id: string;
  side: "player" | "partner" | "system";
  text: string;
  at: number;
  status?: "sending" | "sent" | "failed";
  clientId?: string;
}

export interface QueuedSend {
  text: string;
  clientId: string;
  uiId: string;
}

export interface GameApi {
  status: GameStatus;
  match: MatchInfo | null;
  messages: UiMessage[];
  typing: boolean;
  remainingMs: number;
  reveal: RevealPayload | null;
  guess: Guess | null;
  confidence: number;
  rating: number;
  streak: number;
  submitting: boolean;
  error: string | null;
  reported: boolean;
  draft: string;
  setDraft: (value: string) => void;
  setGuess: (guess: Guess) => void;
  setConfidence: (value: number) => void;
  start: () => Promise<void>;
  cancel: () => void;
  send: (text: string) => Promise<void>;
  retry: (uiId: string) => Promise<void>;
  endChat: () => void;
  submitVote: () => Promise<void>;
  playAgain: () => Promise<void>;
  report: (reason: string) => Promise<void>;
  dismissError: () => void;
  planFor: (plan: LatencyPlan) => Promise<boolean>;
}
