import { ConversationMemory } from "@hoa/bot-engine";
import type { AnalyticsSnapshot, LeaderboardEntry, LeaderboardScope } from "@hoa/shared";
import {
  applyMatchProgress,
  hydrateMatch,
  serializeProgressPatch,
  toMemoryState,
  type ClientMatchProgressPatch,
  type CreateMatchInput,
  type RpcQueueJoinResult,
  type RpcQueuePollResult,
  type SerializedCreateMatchInput,
  type SerializedMatch,
} from "./match-codec";
import type {
  CastVoteInput,
  CastVoteResult,
  EventInput,
  MemoryStore,
  MatchState,
  NewMessageInput,
  QueueJoinInput,
  QueueJoinResult,
  QueuePollInput,
  QueuePollResult,
  ReportRecord,
  SessionState,
  StoredMessage,
} from "./store";

/** Async store surface used by route handlers. Implemented locally (Node) and by the GameWorld DO. */
export interface StoreClient {
  getOrCreateSession(sessionId: string, country?: string): Promise<SessionState>;
  getMatch(id: string): Promise<MatchState | undefined>;
  createMatch(input: CreateMatchInput): Promise<MatchState>;
  abandonActiveMatches(sessionId: string): Promise<void>;
  addMessage(matchId: string, input: NewMessageInput): Promise<StoredMessage | undefined>;
  updateMatchProgress(matchId: string, patch: ClientMatchProgressPatch): Promise<void>;
  recordEvent(name: string, input?: EventInput): Promise<void>;
  joinQueue(input: QueueJoinInput): Promise<QueueJoinResult>;
  pollQueue(input: QueuePollInput): Promise<QueuePollResult>;
  leaveQueue(ticket: string, sessionId: string): Promise<boolean>;
  setTyping(matchId: string, sessionId: string, untilMs: number): Promise<void>;
  castVote(input: CastVoteInput): Promise<CastVoteResult>;
  addReport(input: { matchId?: string; reason: string; details?: string }): Promise<ReportRecord>;
  leaderboard(scope: LeaderboardScope, country?: string): Promise<LeaderboardEntry[]>;
  analytics(): Promise<AnalyticsSnapshot>;
  /** Reserve one paid AI call against the global daily cap. */
  takeAiTurn(limit: number, now?: number): Promise<boolean>;
}

interface GameWorldRpc {
  getOrCreateSession(sessionId: string, country?: string): Promise<SessionState>;
  getMatch(id: string): Promise<SerializedMatch | undefined>;
  createMatch(input: SerializedCreateMatchInput): Promise<SerializedMatch>;
  abandonActiveMatches(sessionId: string): Promise<void>;
  addMessage(matchId: string, input: NewMessageInput): Promise<StoredMessage | undefined>;
  updateMatchProgress(matchId: string, patch: ReturnType<typeof serializeProgressPatch>): Promise<void>;
  recordEvent(name: string, input?: EventInput): Promise<void>;
  joinQueue(input: QueueJoinInput): Promise<RpcQueueJoinResult>;
  pollQueue(input: QueuePollInput): Promise<RpcQueuePollResult>;
  leaveQueue(ticket: string, sessionId: string): Promise<boolean>;
  setTyping(matchId: string, sessionId: string, untilMs: number): Promise<void>;
  castVote(input: CastVoteInput): Promise<CastVoteResult>;
  addReport(input: { matchId?: string; reason: string; details?: string }): Promise<ReportRecord>;
  leaderboard(scope: LeaderboardScope, country?: string): Promise<LeaderboardEntry[]>;
  analytics(): Promise<AnalyticsSnapshot>;
  takeAiTurn(limit: number, now?: number): Promise<boolean>;
}

interface DoNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): GameWorldRpc;
}

function localStore(mem: MemoryStore): StoreClient {
  return {
    getOrCreateSession: async (sessionId, country) => mem.getOrCreateSession(sessionId, country),
    getMatch: async (id) => mem.getMatch(id),
    createMatch: async (input) =>
      mem.createMatch({
        ...input,
        memory: ConversationMemory.fromSerialized(toMemoryState(input.memory)),
      }),
    abandonActiveMatches: async (sessionId) => {
      mem.abandonActiveMatches(sessionId);
    },
    addMessage: async (matchId, input) => mem.addMessage(matchId, input),
    updateMatchProgress: async (matchId, patch) => {
      const match = mem.getMatch(matchId);
      if (match) applyMatchProgress(match, serializeProgressPatch(patch));
    },
    recordEvent: async (name, input) => {
      mem.recordEvent(name, input);
    },
    joinQueue: async (input) => mem.joinQueue(input),
    pollQueue: async (input) => mem.pollQueue(input),
    leaveQueue: async (ticket, sessionId) => mem.leaveQueue(ticket, sessionId),
    setTyping: async (matchId, sessionId, untilMs) => {
      mem.setTyping(matchId, sessionId, untilMs);
    },
    castVote: async (input) => mem.castVote(input),
    addReport: async (input) => mem.addReport(input),
    leaderboard: async (scope, country) => mem.leaderboard(scope, country),
    analytics: async () => mem.analytics(),
    takeAiTurn: async (limit, now) => mem.takeAiTurn(limit, now),
  };
}

function remoteStore(stub: GameWorldRpc): StoreClient {
  return {
    getOrCreateSession: (sessionId, country) => stub.getOrCreateSession(sessionId, country),
    getMatch: async (id) => {
      const raw = await stub.getMatch(id);
      return raw ? hydrateMatch(raw) : undefined;
    },
    createMatch: async (input) => hydrateMatch(await stub.createMatch(serializeMatchInput(input))),
    abandonActiveMatches: (sessionId) => stub.abandonActiveMatches(sessionId),
    addMessage: (matchId, input) => stub.addMessage(matchId, input),
    updateMatchProgress: (matchId, patch) => stub.updateMatchProgress(matchId, serializeProgressPatch(patch)),
    recordEvent: (name, input) => stub.recordEvent(name, input),
    joinQueue: async (input) => {
      const result = await stub.joinQueue(input);
      return result.status === "matched" ? { status: "matched", match: hydrateMatch(result.match) } : result;
    },
    pollQueue: async (input) => {
      const result = await stub.pollQueue(input);
      return result.status === "matched" ? { status: "matched", match: hydrateMatch(result.match) } : result;
    },
    leaveQueue: (ticket, sessionId) => stub.leaveQueue(ticket, sessionId),
    setTyping: (matchId, sessionId, untilMs) => stub.setTyping(matchId, sessionId, untilMs),
    castVote: (input) => stub.castVote(input),
    addReport: (input) => stub.addReport(input),
    leaderboard: (scope, country) => stub.leaderboard(scope, country),
    analytics: () => stub.analytics(),
    takeAiTurn: (limit, now) => stub.takeAiTurn(limit, now),
  };
}

function serializeMatchInput(input: CreateMatchInput): SerializedCreateMatchInput {
  return { ...input, memory: toMemoryState(input.memory) };
}

/**
 * Resolve the GameWorld Durable Object when running on Cloudflare. Returns undefined on
 * plain Node hosts (and during `next dev`, where the local in-process store is enough).
 */
async function resolveStub(): Promise<GameWorldRpc | undefined> {
  if (process.env.NODE_ENV === "development") return undefined;
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const env = getCloudflareContext().env as { GAME_WORLD?: DoNamespace } | undefined;
    const ns = env?.GAME_WORLD;
    if (!ns) return undefined;
    return ns.get(ns.idFromName("global"));
  } catch {
    return undefined;
  }
}

interface StoreGlobal {
  // Only the plain-Node fallback is cached. Durable Object stubs are request-scoped
  // I/O objects in Workers, so they must be recreated for every request.
  __hoaLocalStore?: MemoryStore;
}

const globalStore = globalThis as typeof globalThis & StoreGlobal;

export async function getStore(): Promise<StoreClient> {
  const stub = await resolveStub();
  if (stub) return remoteStore(stub);
  if (!globalStore.__hoaLocalStore) {
    const { MemoryStore: LocalMemoryStore } = await import("./store");
    globalStore.__hoaLocalStore = new LocalMemoryStore();
  }
  return localStore(globalStore.__hoaLocalStore);
}
