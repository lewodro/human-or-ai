import type { ChatMessage, Guess, LatencyPlan, Side, TurnMessage } from "./types";

export type ClientToServer =
  | { type: "queue:join"; mode: "classic" | "quick" }
  | { type: "queue:leave" }
  | { type: "chat:send"; matchId: string; text: string }
  | { type: "chat:typing"; matchId: string; typing: boolean }
  | { type: "vote"; matchId: string; guess: Guess; confidence: number }
  | { type: "report"; matchId: string; reason: string };

export type ServerToClient =
  | { type: "hello"; sessionId: string; handle: string }
  | { type: "queue:status"; position: number; since: number }
  | { type: "match:found"; matchId: string; startsAt: number; endsAt: number; durationMs: number }
  | { type: "chat:message"; message: ChatMessage }
  | { type: "chat:typing"; side: Side | "self"; typing: boolean }
  | { type: "chat:turn"; messages: TurnMessage[] }
  | { type: "match:expired"; matchId: string }
  | { type: "match:reveal"; matchId: string; truth: "human" | "bot" }
  | { type: "error"; code: string; message: string };

export interface MatchWireState {
  matchId: string;
  startsAt: number;
  endsAt: number;
  durationMs: number;
}

export type TypingPlanWire = LatencyPlan;
