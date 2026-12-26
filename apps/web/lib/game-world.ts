import { DurableObject, type DurableObjectState } from "cloudflare:workers";
import { ConversationMemory, personaProfileKey } from "@hoa/bot-engine";
import type { AnalyticsSnapshot, LeaderboardEntry, LeaderboardScope } from "@hoa/shared";
import {
  applyMatchProgress,
  serializeMatch,
  hydrateMatch,
  type MatchProgressPatch,
  type RpcQueueJoinResult,
  type RpcQueuePollResult,
  type SerializedCreateMatchInput,
  type SerializedMatch,
} from "./match-codec";
import {
  MemoryStore,
  isHumanMatch,
  otherParticipant,
  type CastVoteInput,
  type CastVoteResult,
  type EventInput,
  type MatchState,
  type NewMessageInput,
  type PersonaRating,
  type QueueEntry,
  type QueueJoinInput,
  type QueuePollInput,
  type ReportRecord,
  type SessionState,
  type StoredMessage,
  type VoteRecord,
} from "./store";

interface GameWorldEnv {
  SEED_DEMO?: string;
  [key: string]: unknown;
}

const SESSION = "s:";
const MATCH = "m:";
const RATING = "r:";
const QUEUE = "q:";
const VOTE = "v:";
const ADVERSARIAL = "adv:";
const REPORT = "rep:";
const AI_TURN = "ai:";

const MAX_STORED_VOTES = 5000;
const voteKey = (seq: number) => `${VOTE}${String(seq).padStart(10, "0")}`;

/**
 * A single Durable Object owns all mutable game state so every isolate (and every
 * colo) sees the same sessions, matches, queue and votes. State lives in the object's
 * SQLite-backed storage, so it survives eviction and redeploys.
 */
export class GameWorld extends DurableObject<GameWorldEnv> {
  private world: MemoryStore;
  private ready: Promise<void>;
  private voteSeq = 0;
  private queueKeys = new Set<string>();

  constructor(ctx: DurableObjectState, env: GameWorldEnv) {
    super(ctx, env);
    const seedDemo = env.SEED_DEMO === "true" ? true : env.SEED_DEMO === "false" ? false : process.env.NODE_ENV !== "production";
    this.world = new MemoryStore({ seedDemo });
    this.world.onMatchRemoved = (id) => {
      this.ctx.waitUntil(this.ctx.storage.delete(`${MATCH}${id}`));
    };
    this.ready = ctx.blockConcurrencyWhile(async () => {
      await this.load();
    });
  }

  // ── storage hydration ───────────────────────────────────────────────────────

  private async load(): Promise<void> {
    const { storage } = this.ctx;
    const [sessions, matches, ratings, queue, votes, adversarial, aiTurns] = await Promise.all([
      storage.list<SessionState>({ prefix: SESSION }),
      storage.list<SerializedMatch>({ prefix: MATCH }),
      storage.list<PersonaRating>({ prefix: RATING }),
      storage.list<QueueEntry>({ prefix: QUEUE }),
      storage.list<VoteRecord>({ prefix: VOTE }),
      storage.list<number>({ prefix: ADVERSARIAL }),
      storage.list<number>({ prefix: AI_TURN }),
    ]);

    for (const session of sessions.values()) this.world.sessions.set(session.id, session);
    for (const raw of matches.values()) {
      const match = hydrateMatch(raw);
      this.world.matches.set(match.id, match);
    }
    for (const [key, rating] of ratings) this.world.personaRatings.set(key.slice(RATING.length), rating);
    for (const [key, count] of aiTurns) this.world.aiTurns.set(key.slice(AI_TURN.length), Number(count) || 0);
    for (const entry of queue.values()) {
      this.world.queue.set(entry.ticket, entry);
      this.queueKeys.add(entry.ticket);
    }

    const sortedVotes = [...votes.entries()].sort(([a], [b]) => a.localeCompare(b));
    for (const [, vote] of sortedVotes.slice(-MAX_STORED_VOTES)) this.world.votes.push(vote);
    for (const [key] of sortedVotes) {
      const n = Number(key.slice(VOTE.length));
      if (Number.isFinite(n) && n > this.voteSeq) this.voteSeq = n;
    }

    // Only adversarial event counts feed analytics; rebuild synthetic events from them.
    for (const [key, count] of adversarial) {
      const name = `adversarial:${key.slice(ADVERSARIAL.length)}`;
      const n = Math.max(0, Math.min(Math.floor(count), 5000));
      for (let i = 0; i < n; i++) this.world.events.push({ name, at: 0 });
    }
  }

  private persistSession(session: SessionState): Promise<void> {
    return this.ctx.storage.put(`${SESSION}${session.id}`, session);
  }

  private persistMatch(match: MatchState): Promise<void> {
    return this.ctx.storage.put(`${MATCH}${match.id}`, serializeMatch(match));
  }

  private async syncQueue(): Promise<void> {
    const present = new Set(this.world.queue.keys());
    const writes: Promise<unknown>[] = [];
    for (const ticket of present) {
      writes.push(this.ctx.storage.put(`${QUEUE}${ticket}`, this.world.queue.get(ticket)));
    }
    for (const ticket of this.queueKeys) {
      if (!present.has(ticket)) writes.push(this.ctx.storage.delete(`${QUEUE}${ticket}`));
    }
    await Promise.all(writes);
    this.queueKeys = present;
  }

  private async persistNewestVote(): Promise<void> {
    const vote = this.world.votes[this.world.votes.length - 1];
    if (!vote) return;
    const seq = ++this.voteSeq;
    await this.ctx.storage.put(voteKey(seq), vote);
    if (seq > MAX_STORED_VOTES) await this.ctx.storage.delete(voteKey(seq - MAX_STORED_VOTES));
  }

  // ── RPC surface (called from route handlers through the store client) ───────

  async getOrCreateSession(sessionId: string, country?: string): Promise<SessionState> {
    await this.ready;
    const session = this.world.getOrCreateSession(sessionId, country);
    await this.persistSession(session);
    return session;
  }

  async getMatch(id: string): Promise<SerializedMatch | undefined> {
    await this.ready;
    const match = this.world.getMatch(id);
    return match ? serializeMatch(match) : undefined;
  }

  async createMatch(input: SerializedCreateMatchInput): Promise<SerializedMatch> {
    await this.ready;
    const match = this.world.createMatch({
      ...input,
      memory: ConversationMemory.fromSerialized(input.memory),
    });
    await this.persistMatch(match);
    return serializeMatch(match);
  }

  async abandonActiveMatches(sessionId: string): Promise<void> {
    await this.ready;
    const touched = this.world.abandonActiveMatches(sessionId);
    for (const id of touched) {
      const match = this.world.getMatch(id);
      if (match) await this.persistMatch(match);
    }
    await this.syncQueue();
  }

  async addMessage(matchId: string, input: NewMessageInput): Promise<StoredMessage | undefined> {
    await this.ready;
    const message = this.world.addMessage(matchId, input);
    const match = this.world.getMatch(matchId);
    if (match) await this.persistMatch(match);
    return message;
  }

  async updateMatchProgress(matchId: string, patch: MatchProgressPatch): Promise<void> {
    await this.ready;
    const match = this.world.getMatch(matchId);
    if (!match) return;
    applyMatchProgress(match, patch);
    await this.persistMatch(match);
  }

  async recordEvent(name: string, input: EventInput = {}): Promise<void> {
    await this.ready;
    this.world.recordEvent(name, input);
    if (name.startsWith("adversarial:")) {
      const key = `${ADVERSARIAL}${name.slice("adversarial:".length)}`;
      const previous = (await this.ctx.storage.get<number>(key)) ?? 0;
      await this.ctx.storage.put(key, previous + 1);
    }
  }

  async joinQueue(input: QueueJoinInput): Promise<RpcQueueJoinResult> {
    await this.ready;
    const result = this.world.joinQueue(input);
    await this.syncQueue();
    if (result.status === "matched") {
      await this.persistMatch(result.match);
      return { status: "matched", match: serializeMatch(result.match) };
    }
    return result;
  }

  async pollQueue(input: QueuePollInput): Promise<RpcQueuePollResult> {
    await this.ready;
    const result = this.world.pollQueue(input);
    await this.syncQueue();
    if (result.status === "matched") return { status: "matched", match: serializeMatch(result.match) };
    return result;
  }

  async leaveQueue(ticket: string, sessionId: string): Promise<boolean> {
    await this.ready;
    const left = this.world.leaveQueue(ticket, sessionId);
    await this.syncQueue();
    return left;
  }

  async setTyping(matchId: string, sessionId: string, untilMs: number): Promise<void> {
    await this.ready;
    this.world.setTyping(matchId, sessionId, untilMs);
    const match = this.world.getMatch(matchId);
    if (match && (match.participants?.length ?? 0) > 0) await this.persistMatch(match);
  }

  async castVote(input: CastVoteInput): Promise<CastVoteResult> {
    await this.ready;
    const before = this.world.votes[this.world.votes.length - 1];
    const result = this.world.castVote(input);
    if (result.status !== "ok") return result;

    const match = this.world.getMatch(input.matchId);
    if (!match) return { status: "not_found" };
    const session = this.world.getSession(input.sessionId);
    if (session) await this.persistSession(session);

    if (isHumanMatch(match)) {
      const otherId = otherParticipant(match, input.sessionId);
      const other = otherId ? this.world.getSession(otherId) : undefined;
      if (other) await this.persistSession(other);
    } else if (match.persona) {
      const key = personaProfileKey(match.persona);
      const rating = this.world.personaRatings.get(key);
      if (rating) await this.ctx.storage.put(`${RATING}${key}`, rating);
    }
    await this.persistMatch(match);

    const newest = this.world.votes[this.world.votes.length - 1];
    if (newest && newest !== before) await this.persistNewestVote();
    return result;
  }

  async addReport(input: { matchId?: string; reason: string; details?: string }): Promise<ReportRecord> {
    await this.ready;
    const report = this.world.addReport(input);
    await this.ctx.storage.put(`${REPORT}${report.id}`, report);
    return report;
  }

  async leaderboard(scope: LeaderboardScope, country?: string): Promise<LeaderboardEntry[]> {
    await this.ready;
    return this.world.leaderboard(scope, country);
  }

  /**
   * Reserve one paid-model call for the current UTC day (capped across all isolates).
   * Persisted so a restart/redeploy cannot reset the daily spend cap.
   */
  async takeAiTurn(limit: number, now = Date.now()): Promise<boolean> {
    await this.ready;
    const allowed = this.world.takeAiTurn(limit, now);
    if (allowed) {
      const day = new Date(now).toISOString().slice(0, 10);
      await this.ctx.storage.put(`${AI_TURN}${day}`, this.world.aiTurns.get(day) ?? 0);
    }
    return allowed;
  }

  async analytics(): Promise<AnalyticsSnapshot> {
    await this.ready;
    return this.world.analytics();
  }
}
