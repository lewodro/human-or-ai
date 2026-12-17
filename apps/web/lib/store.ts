import type {
  AnalyticsSnapshot,
  Difficulty,
  LeaderboardEntry,
  LeaderboardScope,
  PartnerKind,
  Persona,
  PersonaArchetype,
  RevealPayload,
  Tell,
  TurnMessage,
} from "@hoa/shared";
import type { ConversationMemory } from "@hoa/bot-engine";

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
  turnCache?: Map<string, TurnMessage[]>;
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

  constructor() {
    const shouldSeed =
      process.env.SEED_DEMO === "true" ||
      (process.env.NODE_ENV !== "production" && process.env.SEED_DEMO !== "false");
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
    if (this.matches.size > 300) {
      const oldest = [...this.matches.values()].sort((a, b) => a.startedAt - b.startedAt)[0];
      if (oldest) this.matches.delete(oldest.id);
    }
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

  abandonActiveMatches(sessionId: string): void {
    const now = Date.now();
    for (const match of this.matches.values()) {
      if (match.sessionId === sessionId && !match.voted && match.endsAt > now) {
        match.abandoned = true;
        match.endsAt = now;
      }
    }
  }

  addMessage(matchId: string, input: Omit<StoredMessage, "id" | "at"> & { at?: number }): StoredMessage | undefined {
    const match = this.matches.get(matchId);
    if (!match) return undefined;
    const message: StoredMessage = { ...input, id: id("msg"), at: input.at ?? Date.now() };
    match.messages.push(message);
    return message;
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
