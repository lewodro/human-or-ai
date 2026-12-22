import { ConversationMemory, type ConversationMemoryState } from "@hoa/bot-engine";
import type { Difficulty, PartnerKind, Persona, TurnMessage } from "@hoa/shared";
import type { MatchState } from "./store";

/** Either a live memory object or its plain serialized snapshot. */
export type MemoryLike = ConversationMemory | ConversationMemoryState;

export interface SerializedMatch extends Omit<MatchState, "memory"> {
  memory: ConversationMemoryState;
}

export interface CreateMatchInput {
  sessionId: string;
  persona?: Persona;
  partnerKind: PartnerKind;
  difficulty: Difficulty;
  country: string;
  startedAt: number;
  endsAt: number;
  memory: MemoryLike;
  mode?: "classic" | "quick";
}

export interface SerializedCreateMatchInput extends Omit<CreateMatchInput, "memory"> {
  memory: ConversationMemoryState;
}

export interface MatchProgressPatch {
  memory?: ConversationMemoryState;
  /** Cache this completed response under clientId for idempotent retries. */
  turnCache?: { clientId: string; messages: TurnMessage[] };
  /** New adversarial categories detected this turn. */
  adversarial?: string[];
}

export interface ClientMatchProgressPatch {
  memory?: MemoryLike;
  turnCache?: { clientId: string; messages: TurnMessage[] };
  adversarial?: string[];
}

export interface RpcMatchedQueueResult {
  status: "matched";
  match: SerializedMatch;
}

export type RpcQueueJoinResult = RpcMatchedQueueResult | { status: "waiting"; ticket: string; waitMs: number };
export type RpcQueuePollResult = RpcQueueJoinResult | { status: "timeout" };

export function isMemoryState(value: MemoryLike): value is ConversationMemoryState {
  return typeof value === "object" && value !== null && !("serialize" in value);
}

export function toMemoryState(memory: MemoryLike): ConversationMemoryState {
  return isMemoryState(memory) ? memory : memory.serialize();
}

export function serializeMatch(match: MatchState): SerializedMatch {
  return { ...match, memory: match.memory.serialize() };
}

export function hydrateMatch(raw: SerializedMatch): MatchState {
  return { ...raw, memory: ConversationMemory.fromSerialized(raw.memory) };
}

export function serializeCreateInput(input: CreateMatchInput): SerializedCreateMatchInput {
  return { ...input, memory: toMemoryState(input.memory) };
}

export function serializeProgressPatch(patch: ClientMatchProgressPatch): MatchProgressPatch {
  return {
    memory: patch.memory ? toMemoryState(patch.memory) : undefined,
    turnCache: patch.turnCache,
    adversarial: patch.adversarial,
  };
}

export function applyMatchProgress(match: MatchState, patch: MatchProgressPatch): void {
  if (patch.memory) match.memory = ConversationMemory.fromSerialized(patch.memory);
  if (patch.turnCache) {
    match.turnCache = { ...(match.turnCache ?? {}), [patch.turnCache.clientId]: patch.turnCache.messages };
  }
  if (patch.adversarial?.length) {
    match.adversarial ??= [];
    for (const category of patch.adversarial) {
      if (!match.adversarial.includes(category)) match.adversarial.push(category);
    }
  }
}
