import { HUMAN_WAIT_MS, ROUND_MS, eloDeltas, scoreVote, type AnalyticsSnapshot, type Difficulty, type LeaderboardEntry, type LeaderboardScope, type PartnerKind, type Persona, type PersonaArchetype, type RevealPayload, type Tell, type TurnMessage } from "@hoa/shared";
import { ConversationMemory, deriveTells, personaProfileKey } from "@hoa/bot-engine";
import { buildShareText } from "./share";

export interface SessionState {
  id: string;
  handle: string;
  country: string;
  rating: number;
  games: number;
  wins: number;
  streak: number;
  weeklyPoints: number;
  weekKey: string;
  recent: boolean[];
  fastVotes: number;
  shadowBanned: boolean;
  createdAt: number;
  lastGameAt?: number;
}

export interface StoredMessage {
  id: string;
  side: "player" | "partner";
  text: string;
  at: number;
  /** human matches: the session that sent this message */
  senderId?: string;
  /** client-generated id used to make sends idempotent */
  clientId?: string;
  meta?: {
    latencyMs?: number;
    words?: number;
    typos?: number;
    emoji?: number;
    split?: boolean;
    provider?: string;
  };
}

export interface MatchState {
  id: string;
  sessionId: string;
  seed: number;
  persona?: Persona;
  partnerKind: PartnerKind;
  difficulty: Difficulty;
  mode: "classic" | "quick";
  country: string;
  startedAt: number;
  endsAt: number;
  messages: StoredMessage[];
  memory: ConversationMemory;
  adversarial: string[];
  voted: boolean;
  abandoned?: boolean;
  votedAt?: number;
  reveal?: RevealPayload;
  /** AI turns cached by clientId so retried sends are idempotent */
  turnCache?: Record<string, TurnMessage[]>;
  /** human-vs-human matches store both participant session ids */
  participants?: string[];
  /** human matches: per-session guesses */
  humanVotes?: Record<string, { guess: "human" | "ai"; confidence: number; at: number }>;
  /** human matches: per-session reveals */
  reveals?: Record<string, RevealPayload>;
  /** human matches: sessions that left without finishing */
  abandonedBy?: string[];
  /** human matches: sessionId → typing-until timestamp */
  typing?: Record<string, number>;
}

export interface QueueEntry {
  ticket: string;
  sessionId: string;
  joinedAt: number;
  expiresAt: number;
  matchedMatchId?: string;
  /** When the pairing happened; matched tickets are pruned 60s after this, not joinedAt. */
  matchedAt?: number;
}

export type QueueJoinResult =
  | { status: "matched"; match: MatchState }
  | { status: "waiting"; ticket: string; waitMs: number };

export type QueuePollResult =
  | { status: "matched"; match: MatchState }
  | { status: "waiting"; ticket: string; waitMs: number }
  | { status: "timeout" };

export type NewMessageInput = Omit<StoredMessage, "id" | "at"> & { at?: number };

export interface CastVoteInput {
  matchId: string;
  sessionId: string;
  guess: "human" | "ai";
  confidence: number;
}

export type CastVoteResult =
  | { status: "ok"; reveal: RevealPayload }
  | { status: "not_found" | "already_voted" | "abandoned" };

export interface EventInput {
  matchId?: string;
  personaKey?: string;
  payload?: Record<string, unknown>;
}

export interface QueueJoinInput {
  sessionId: string;
  country?: string;
  now?: number;
}

export interface QueuePollInput {
  ticket: string;
  sessionId: string;
  now?: number;
}

// ── human-match helpers ──────────────────────────────────────────────────────

export function isHumanMatch(match: MatchState): boolean {
  return match.partnerKind === "human" || (match.participants?.length ?? 0) > 0;
}

export function participantIds(match: MatchState): string[] {
  return match.participants ?? [match.sessionId];
}

export function isParticipant(match: MatchState, sessionId: string): boolean {
  return match.sessionId === sessionId || (match.participants?.includes(sessionId) ?? false);
}

export function otherParticipant(match: MatchState, sessionId: string): string | undefined {
  return participantIds(match).find((id) => id !== sessionId);
}

export function hasVoted(match: MatchState, sessionId: string): boolean {
  if (isHumanMatch(match)) return Boolean(match.humanVotes?.[sessionId] || match.reveals?.[sessionId]);
  return match.voted && match.sessionId === sessionId;
}

export function matchReveal(match: MatchState, sessionId: string): RevealPayload | null {
  if (isHumanMatch(match)) return match.reveals?.[sessionId] ?? null;
  return match.sessionId === sessionId ? (match.reveal ?? null) : null;
}

/** True when the match is over for this viewer (bot abandoned, or any human participant left). */
export function isAbandonedFor(match: MatchState, _sessionId: string): boolean {
  if (isHumanMatch(match)) return (match.abandonedBy?.length ?? 0) > 0;
  return Boolean(match.abandoned);
}

export function partnerTyping(match: MatchState, sessionId: string, now = Date.now()): boolean {
  if (!isHumanMatch(match)) return false;
  const other = otherParticipant(match, sessionId);
  if (!other) return false;
  return (match.typing?.[other] ?? 0) > now;
}

export function humanPartnerMessages(match: MatchState, sessionId: string): { text: string; meta?: StoredMessage["meta"] }[] {
  return match.messages
    .filter((m) => (m.senderId ?? match.sessionId) !== sessionId)
    .map((m) => ({ text: m.text, meta: m.meta }));
}

/** Messages mapped into the viewer's perspective (player = you, partner = the other side). */
export function matchMessagesFor(
  match: MatchState,
  sessionId: string,
): { id: string; side: "player" | "partner"; text: string; at: number }[] {
  if (!isHumanMatch(match)) {
    return match.messages.map((m) => ({ id: m.id, side: m.side, text: m.text, at: m.at }));
  }
  return match.messages.map((m) => ({
    id: m.id,
    side: (m.senderId ?? match.sessionId) === sessionId ? ("player" as const) : ("partner" as const),
    text: m.text,
    at: m.at,
  }));
}

export interface VoteRecord {
  matchId: string;
  sessionId: string;
  guess: "human" | "ai";
  confidence: number;
  truth: PartnerKind;
  correct: boolean;
  points: number;
  ratingDelta: number;
  personaKey?: string;
  archetype?: PersonaArchetype;
  difficulty: Difficulty;
  detectionMs: number;
  tells: Tell[];
  country: string;
  at: number;
}

export interface EventRecord {
  name: string;
  at: number;
  matchId?: string;
  personaKey?: string;
  payload?: Record<string, unknown>;
}

export interface ReportRecord {
  id: string;
  matchId?: string;
  reason: string;
  details?: string;
  at: number;
}

export interface PersonaRating {
  rating: number;
  games: number;
  wins: number;
}

const ADJECTIVES = ["quiet", "late", "salty", "lucky", "tired", "sharp", "soft", "wild", "calm", "lost"];
const NOUNS = ["otter", "comet", "moth", "toast", "pixel", "raven", "sock", "fern", "echo", "bean"];

function makeHandle(): string {
  const a = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const n = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  return `${a}-${n}-${Math.floor(100 + Math.random() * 900)}`;
}

function id(prefix: string): string {
  return `${prefix}_${crypto.randomUUID()}`;
}

export function isoWeekKey(date = new Date()): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

function rollWeek(session: SessionState): void {
  const key = isoWeekKey();
  if (session.weekKey !== key) {
    session.weekKey = key;
    session.weeklyPoints = 0;
  }
}

export class MemoryStore {
  readonly sessions = new Map<string, SessionState>();
  readonly matches = new Map<string, MatchState>();
  readonly personaRatings = new Map<string, PersonaRating>();
  votes: VoteRecord[] = [];
  events: EventRecord[] = [];
  reports: ReportRecord[] = [];
  readonly queue = new Map<string, QueueEntry>();
  /** UTC-day -> AI calls used; persisted by GameWorld to cap paid model spend. */
  readonly aiTurns = new Map<string, number>();
  /** Called when match history eviction drops an old match (lets durable stores delete it). */
  onMatchRemoved?: (matchId: string) => void;

  /** Atomically reserve one AI call for this UTC day, or refuse once the cap is hit. */
  takeAiTurn(limit: number, now = Date.now()): boolean {
    const day = new Date(now).toISOString().slice(0, 10);
    const used = this.aiTurns.get(day) ?? 0;
    if (used >= limit) return false;
    this.aiTurns.set(day, used + 1);
    return true;
  }

  constructor(opts: { seedDemo?: boolean } = {}) {
    const shouldSeed =
      opts.seedDemo ??
      (process.env.SEED_DEMO === "true" ||
        (process.env.NODE_ENV !== "production" && process.env.SEED_DEMO !== "false"));
    if (shouldSeed) this.seedDemo();
  }

  private seedDemo(): void {
    const demos: [string, string, number, number, number, number, number][] = [
      ["late-moth-204", "US", 1274, 41, 25, 3, 640],
      ["quiet-otter-118", "GB", 1238, 33, 19, 0, 520],
      ["sharp-raven-907", "DE", 1211, 28, 16, 2, 480],
      ["soft-fern-331", "IN", 1189, 24, 13, 1, 410],
      ["tired-toast-640", "BR", 1164, 19, 9, 0, 300],
      ["wild-comet-722", "AU", 1140, 17, 7, 1, 260],
      ["calm-pixel-455", "NG", 1098, 12, 5, 0, 180],
      ["lost-sock-819", "PH", 1042, 8, 3, 0, 90],
    ];
    for (const [handle, country, rating, games, wins, streak, weeklyPoints] of demos) {
      const sessionId = `demo_${handle}`;
      this.sessions.set(sessionId, {
        id: sessionId,
        handle,
        country,
        rating,
        games,
        wins,
        streak,
        weeklyPoints,
        weekKey: isoWeekKey(),
        recent: Array.from({ length: Math.min(games, 10) }, (_, i) => i < wins),
        fastVotes: 0,
        shadowBanned: false,
        createdAt: Date.now() - 1000 * 60 * 60 * 24 * 10,
      });
    }
  }

  getOrCreateSession(sessionId: string, country = "XX"): SessionState {
    let session = this.sessions.get(sessionId);
    if (!session) {
      session = {
        id: sessionId,
        handle: makeHandle(),
        country,
        rating: 1000,
        games: 0,
        wins: 0,
        streak: 0,
        weeklyPoints: 0,
        weekKey: isoWeekKey(),
        recent: [],
        fastVotes: 0,
        shadowBanned: false,
        createdAt: Date.now(),
      };
      this.sessions.set(sessionId, session);
    } else if (country !== "XX" && session.country === "XX") {
      session.country = country;
    }
    rollWeek(session);
    return session;
  }

  getSession(sessionId: string): SessionState | undefined {
    return this.sessions.get(sessionId);
  }

  private trimMatches(): void {
    if (this.matches.size > 300) {
      const oldest = [...this.matches.values()].sort((a, b) => a.startedAt - b.startedAt)[0];
      if (oldest) {
        this.matches.delete(oldest.id);
        this.onMatchRemoved?.(oldest.id);
      }
    }
  }

  createMatch(input: {
    sessionId: string;
    persona?: Persona;
    partnerKind: PartnerKind;
    difficulty: Difficulty;
    country: string;
    startedAt: number;
    endsAt: number;
    memory: ConversationMemory;
    mode?: "classic" | "quick";
  }): MatchState {
    this.trimMatches();
    const match: MatchState = {
      id: id("m"),
      sessionId: input.sessionId,
      seed: input.persona?.seed ?? Math.floor(Math.random() * 2 ** 31),
      persona: input.persona,
      partnerKind: input.partnerKind,
      difficulty: input.difficulty,
      mode: input.mode ?? "classic",
      country: input.country,
      startedAt: input.startedAt,
      endsAt: input.endsAt,
      messages: [],
      memory: input.memory,
      adversarial: [],
      voted: false,
    };
    this.matches.set(match.id, match);
    return match;
  }

  getMatch(matchId: string): MatchState | undefined {
    return this.matches.get(matchId);
  }

  /** Creates a two-person match. Neither participant gets a persona. */
  createHumanMatch(input: {
    sessionA: string;
    sessionB: string;
    country?: string;
    startedAt?: number;
    endsAt?: number;
    difficulty?: Difficulty;
  }): MatchState {
    this.trimMatches();
    const startedAt = input.startedAt ?? Date.now();
    const match: MatchState = {
      id: id("m"),
      sessionId: input.sessionA,
      seed: Math.floor(Math.random() * 2 ** 31),
      partnerKind: "human",
      difficulty: input.difficulty ?? "medium",
      mode: "classic",
      country: input.country ?? "XX",
      startedAt,
      endsAt: input.endsAt ?? startedAt + ROUND_MS,
      messages: [],
      memory: new ConversationMemory([]),
      adversarial: [],
      voted: false,
      participants: [input.sessionA, input.sessionB],
      humanVotes: {},
      reveals: {},
      abandonedBy: [],
      typing: {},
    };
    this.matches.set(match.id, match);
    return match;
  }

  /** Adds this session to the human queue, pairing immediately with a waiting stranger. */
  joinQueue(input: QueueJoinInput): QueueJoinResult {
    const now = input.now ?? Date.now();
    this.pruneQueue(now);
    this.leaveQueueBySession(input.sessionId);
    for (const entry of this.queue.values()) {
      if (entry.matchedMatchId) continue;
      if (entry.sessionId === input.sessionId) continue;
      if (now >= entry.expiresAt) continue;
      const match = this.createHumanMatch({
        sessionA: entry.sessionId,
        sessionB: input.sessionId,
        country: this.getSession(entry.sessionId)?.country ?? input.country ?? "XX",
        startedAt: now,
      });
      entry.matchedMatchId = match.id;
      entry.matchedAt = now;
      this.recordEvent("human_match_started", { matchId: match.id });
      return { status: "matched", match };
    }
    const ticket = `q_${crypto.randomUUID()}`;
    const entry: QueueEntry = {
      ticket,
      sessionId: input.sessionId,
      joinedAt: now,
      expiresAt: now + HUMAN_WAIT_MS,
    };
    this.queue.set(ticket, entry);
    return { status: "waiting", ticket, waitMs: HUMAN_WAIT_MS };
  }

  pollQueue(input: QueuePollInput): QueuePollResult {
    const now = input.now ?? Date.now();
    this.pruneQueue(now);
    const entry = this.queue.get(input.ticket);
    if (!entry || entry.sessionId !== input.sessionId) return { status: "timeout" };
    if (entry.matchedMatchId) {
      this.queue.delete(entry.ticket);
      const match = this.matches.get(entry.matchedMatchId);
      if (!match) return { status: "timeout" };
      return { status: "matched", match };
    }
    if (now >= entry.expiresAt) {
      this.queue.delete(entry.ticket);
      return { status: "timeout" };
    }
    return { status: "waiting", ticket: entry.ticket, waitMs: entry.expiresAt - now };
  }

  leaveQueue(ticket: string, sessionId: string): boolean {
    const entry = this.queue.get(ticket);
    if (!entry || entry.sessionId !== sessionId || entry.matchedMatchId) return false;
    this.queue.delete(ticket);
    return true;
  }

  leaveQueueBySession(sessionId: string): void {
    for (const [ticket, entry] of this.queue) {
      if (entry.sessionId === sessionId && !entry.matchedMatchId) this.queue.delete(ticket);
    }
  }

  private pruneQueue(now: number): void {
    for (const [ticket, entry] of this.queue) {
      // Keep freshly matched tickets around long enough for the waiter's next poll.
      // Time the match window from matchedAt so a pairing late in the wait window still
      // gets the full 60s for the waiter to pick up its match.
      if (entry.matchedMatchId) {
        if (now - (entry.matchedAt ?? entry.joinedAt) > 60_000) this.queue.delete(ticket);
      } else if (now - entry.joinedAt > HUMAN_WAIT_MS + 5_000) {
        this.queue.delete(ticket);
      }
    }
  }

  setTyping(matchId: string, sessionId: string, untilMs: number): void {
    const match = this.matches.get(matchId);
    if (!match || !isHumanMatch(match)) return;
    match.typing ??= {};
    match.typing[sessionId] = untilMs;
  }

  abandonActiveMatches(sessionId: string): string[] {
    const now = Date.now();
    const touched: string[] = [];
    this.leaveQueueBySession(sessionId);
    for (const match of this.matches.values()) {
      if (match.endsAt <= now) continue;
      if (isHumanMatch(match)) {
        if (!isParticipant(match, sessionId)) continue;
        if (hasVoted(match, sessionId)) continue;
        match.abandonedBy ??= [];
        if (!match.abandonedBy.includes(sessionId)) match.abandonedBy.push(sessionId);
        match.endsAt = Math.min(match.endsAt, now);
        touched.push(match.id);
        continue;
      }
      if (match.sessionId === sessionId && !match.voted) {
        match.abandoned = true;
        match.endsAt = now;
        touched.push(match.id);
      }
    }
    return touched;
  }

  addMessage(matchId: string, input: NewMessageInput): StoredMessage | undefined {
    const match = this.matches.get(matchId);
    if (!match) return undefined;
    const message: StoredMessage = { ...input, id: id("msg"), at: input.at ?? Date.now() };
    match.messages.push(message);
    return message;
  }

  /**
   * Applies a validated vote in one synchronous step: Elo (persona or opponent),
   * streak/points, shadow-ban heuristic, reveals, vote log and event.
   */
  castVote(input: CastVoteInput): CastVoteResult {
    const match = this.matches.get(input.matchId);
    if (!match) return { status: "not_found" };
    const session = this.getOrCreateSession(input.sessionId);
    if (!isParticipant(match, session.id)) return { status: "not_found" };
    if (hasVoted(match, session.id)) return { status: "already_voted" };

    const human = isHumanMatch(match);
    const abandoned = human ? (match.abandonedBy?.includes(session.id) ?? false) : Boolean(match.abandoned);
    if (abandoned) return { status: "abandoned" };

    const { guess, confidence } = input;
    const truth = match.partnerKind;
    const truthGuess = truth === "bot" ? "ai" : "human";
    const correct = guess === truthGuess;
    const streakBefore = session.streak;
    const { points, multiplier } = scoreVote({ correct, confidence, streak: streakBefore });

    let ratingDelta = 0;
    const personaKey = !human && match.persona ? personaProfileKey(match.persona) : undefined;
    if (!human && match.persona && personaKey) {
      const bot = this.getPersonaRating(personaKey);
      const elo = eloDeltas({
        playerRating: session.rating,
        opponentRating: bot.rating,
        playerWon: correct,
      });
      ratingDelta = elo.player;
      this.updatePersonaRating(personaKey, elo.opponent, !correct);
    } else if (human) {
      // Two humans: zero-sum Elo against the other player's rating.
      const otherId = otherParticipant(match, session.id);
      const other = otherId ? this.getSession(otherId) : undefined;
      if (other) {
        const elo = eloDeltas({
          playerRating: session.rating,
          opponentRating: other.rating,
          playerWon: correct,
        });
        ratingDelta = elo.player;
        other.rating += elo.opponent;
      }
    }

    const detectionMs = Date.now() - match.startedAt;

    // Anti-cheat: a high-confidence vote within 1.5s of starting (twice) is not a human read.
    if (detectionMs < 1500 && confidence >= 90) session.fastVotes += 1;
    if (session.fastVotes >= 2) session.shadowBanned = true;

    const ratingBefore = session.rating;
    session.rating += ratingDelta;
    session.games += 1;
    if (correct) session.wins += 1;
    session.streak = correct ? session.streak + 1 : 0;
    if (!session.shadowBanned) session.weeklyPoints += Math.max(0, points);
    session.recent = [...session.recent, correct].slice(-10);
    session.lastGameAt = Date.now();

    const tells = deriveTells({
      truth,
      difficulty: match.difficulty,
      adversarialCategories: match.adversarial,
      partnerMessages: human
        ? humanPartnerMessages(match, session.id)
        : match.messages.filter((m) => m.side === "partner").map((m) => ({ text: m.text, meta: m.meta })),
    });

    const base: Omit<RevealPayload, "shareText"> = {
      matchId: match.id,
      truth,
      persona: match.persona
        ? {
            archetype: match.persona.archetype,
            age: match.persona.age,
            country: match.persona.country,
            job: match.persona.job,
            difficulty: match.persona.difficulty,
            mood: match.persona.mood,
          }
        : undefined,
      tells,
      guess,
      confidence,
      correct,
      points,
      streak: session.streak,
      streakMultiplier: multiplier,
      ratingBefore,
      ratingAfter: session.rating,
      ratingDelta,
      accuracy: session.games > 0 ? session.wins / session.games : 0,
    };
    const reveal: RevealPayload = { ...base, shareText: buildShareText(base) };

    if (human) {
      match.humanVotes ??= {};
      match.reveals ??= {};
      match.humanVotes[session.id] = { guess, confidence, at: Date.now() };
      match.reveals[session.id] = reveal;
    } else {
      match.voted = true;
      match.votedAt = Date.now();
      match.reveal = reveal;
    }

    this.recordVote({
      matchId: match.id,
      sessionId: session.id,
      guess,
      confidence,
      truth,
      correct,
      points,
      ratingDelta,
      personaKey,
      archetype: match.persona?.archetype,
      difficulty: match.difficulty,
      detectionMs,
      tells,
      country: session.country,
      at: Date.now(),
    });

    this.recordEvent("vote_cast", {
      matchId: match.id,
      personaKey,
      payload: { guess, confidence, correct, points, detectionMs, difficulty: match.difficulty, truth },
    });

    return { status: "ok", reveal };
  }

  getPersonaRating(key: string): PersonaRating {
    let entry = this.personaRatings.get(key);
    if (!entry) {
      entry = { rating: 1000, games: 0, wins: 0 };
      this.personaRatings.set(key, entry);
    }
    return entry;
  }

  updatePersonaRating(key: string, delta: number, botWon: boolean): PersonaRating {
    const entry = this.getPersonaRating(key);
    entry.rating += delta;
    entry.games += 1;
    if (botWon) entry.wins += 1;
    return entry;
  }

  recordVote(vote: VoteRecord): void {
    this.votes.push(vote);
    if (this.votes.length > 5000) this.votes.shift();
  }

  recordEvent(name: string, input: { matchId?: string; personaKey?: string; payload?: Record<string, unknown> } = {}): void {
    this.events.push({ name, at: Date.now(), ...input });
    if (this.events.length > 20000) this.events.shift();
  }

  addReport(input: { matchId?: string; reason: string; details?: string }): ReportRecord {
    const report: ReportRecord = { id: id("rep"), at: Date.now(), ...input };
    this.reports.push(report);
    return report;
  }

  leaderboard(scope: LeaderboardScope, country?: string): LeaderboardEntry[] {
    const sessions = [...this.sessions.values()].filter((s) => {
      rollWeek(s);
      return s.games > 0 && !s.shadowBanned;
    });
    const filtered = scope === "country" ? sessions.filter((s) => s.country === (country ?? "XX")) : sessions;
    filtered.sort((a, b) =>
      scope === "weekly" ? b.weeklyPoints - a.weeklyPoints || b.rating - a.rating : b.rating - a.rating,
    );
    return filtered.slice(0, 25).map((s, index) => ({
      rank: index + 1,
      handle: s.handle,
      country: s.country,
      rating: s.rating,
      games: s.games,
      wins: s.wins,
      streak: s.streak,
      weeklyPoints: s.weeklyPoints,
    }));
  }

  analytics(): AnalyticsSnapshot {
    const votes = this.votes;
    const totalVotes = votes.length;
    const correct = votes.filter((v) => v.correct).length;
    const baseGuessAi = totalVotes ? votes.filter((v) => v.guess === "ai").length / totalVotes : 0;

    const personaMap = new Map<
      string,
      { archetype: PersonaArchetype; difficulty: Difficulty; games: number; fooled: number; ms: number }
    >();
    for (const vote of votes) {
      if (vote.truth !== "bot" || !vote.personaKey || !vote.archetype) continue;
      const row =
        personaMap.get(vote.personaKey) ??
        { archetype: vote.archetype, difficulty: vote.difficulty, games: 0, fooled: 0, ms: 0 };
      row.games += 1;
      row.fooled += vote.correct ? 0 : 1;
      row.ms += vote.detectionMs;
      personaMap.set(vote.personaKey, row);
    }

    const tellMap = new Map<string, { label: string; shown: number; aiGuess: number; aiTruth: number }>();
    for (const vote of votes) {
      for (const tell of vote.tells) {
        const row = tellMap.get(tell.id) ?? { label: tell.label, shown: 0, aiGuess: 0, aiTruth: 0 };
        row.shown += 1;
        if (vote.guess === "ai") row.aiGuess += 1;
        if (vote.truth === "bot") row.aiTruth += 1;
        tellMap.set(tell.id, row);
      }
    }

    const adversarialMap = new Map<string, number>();
    for (const event of this.events) {
      if (!event.name.startsWith("adversarial:")) continue;
      const category = event.name.slice("adversarial:".length);
      adversarialMap.set(category, (adversarialMap.get(category) ?? 0) + 1);
    }

    const difficultyMap = new Map<Difficulty, { games: number; correct: number }>();
    for (const vote of votes) {
      const row = difficultyMap.get(vote.difficulty) ?? { games: 0, correct: 0 };
      row.games += 1;
      if (vote.correct) row.correct += 1;
      difficultyMap.set(vote.difficulty, row);
    }

    return {
      totalGames: this.matches.size,
      totalVotes,
      overallAccuracy: totalVotes ? correct / totalVotes : 0,
      avgDetectionMs: totalVotes ? votes.reduce((sum, v) => sum + v.detectionMs, 0) / totalVotes : 0,
      personas: [...personaMap.entries()]
        .map(([key, row]) => ({
          key,
          archetype: row.archetype,
          difficulty: row.difficulty,
          games: row.games,
          fooledRate: row.games ? row.fooled / row.games : 0,
          avgDetectionMs: row.games ? row.ms / row.games : 0,
          rating: this.personaRatings.get(key)?.rating ?? 1000,
        }))
        .sort((a, b) => b.games - a.games),
      tells: [...tellMap.entries()]
        .map(([tellId, row]) => {
          const guessAiRate = row.shown ? row.aiGuess / row.shown : 0;
          return {
            id: tellId,
            label: row.label,
            shown: row.shown,
            guessAiRate,
            lift: guessAiRate - baseGuessAi,
            aiTruthRate: row.shown ? row.aiTruth / row.shown : 0,
            humanTruthRate: row.shown ? 1 - row.aiTruth / row.shown : 0,
          };
        })
        .sort((a, b) => b.shown - a.shown),
      adversarial: [...adversarialMap.entries()]
        .map(([category, count]) => ({ category, count }))
        .sort((a, b) => b.count - a.count),
      difficulty: [...difficultyMap.entries()].map(([tier, row]) => ({
        tier,
        games: row.games,
        accuracy: row.games ? row.correct / row.games : 0,
      })),
    };
  }
}

const globalStore = globalThis as typeof globalThis & { __hoaStore?: MemoryStore };
export const store: MemoryStore = (globalStore.__hoaStore ??= new MemoryStore());
