import { beforeAll, describe, expect, it } from "vitest";
import type { Tell } from "@hoa/shared";
import { ConversationMemory } from "@hoa/bot-engine";

process.env.SEED_DEMO = "false";

let MemoryStore: typeof import("../lib/store").MemoryStore;
let isoWeekKey: typeof import("../lib/store").isoWeekKey;

beforeAll(async () => {
  ({ MemoryStore, isoWeekKey } = await import("../lib/store"));
});

function makeStore() {
  return new MemoryStore();
}

function makeMatch(store: InstanceType<typeof MemoryStore>, sessionId: string) {
  return store.createMatch({
    sessionId,
    partnerKind: "bot",
    difficulty: "medium",
    country: "GB",
    startedAt: Date.now() - 30_000,
    endsAt: Date.now() + 60_000,
    memory: new ConversationMemory([]),
  });
}

const tell: Tell = { id: "fast", label: "Fast replies", detail: "…", favors: "ai", strength: "weak" };

describe("MemoryStore sessions", () => {
  it("creates an anonymous session with default rating and no games", () => {
    const store = makeStore();
    const session = store.getOrCreateSession("s1", "GB");
    expect(session.rating).toBe(1000);
    expect(session.games).toBe(0);
    expect(session.country).toBe("GB");
    expect(session.handle).toMatch(/^[a-z]+-[a-z]+-\d{3}$/);
  });

  it("keeps the first known country and upgrades from XX later", () => {
    const store = makeStore();
    store.getOrCreateSession("s1", "XX");
    expect(store.getOrCreateSession("s1", "DE").country).toBe("DE");
    expect(store.getOrCreateSession("s1", "FR").country).toBe("DE");
  });

  it("resets weekly points when the ISO week changes", () => {
    const store = makeStore();
    const session = store.getOrCreateSession("s1", "GB");
    session.weeklyPoints = 500;
    session.weekKey = "1999-W01";
    store.getOrCreateSession("s1", "GB");
    expect(session.weeklyPoints).toBe(0);
    expect(session.weekKey).toBe(isoWeekKey());
  });
});

describe("MemoryStore matches", () => {
  it("creates a match with no reveal and no vote", () => {
    const store = makeStore();
    const match = makeMatch(store, "s1");
    expect(match.voted).toBe(false);
    expect(match.reveal).toBeUndefined();
    expect(match.messages).toEqual([]);
  });

  it("appends messages in order", () => {
    const store = makeStore();
    const match = makeMatch(store, "s1");
    store.addMessage(match.id, { side: "player", text: "hey" });
    store.addMessage(match.id, { side: "partner", text: "yo" });
    expect(match.messages.map((m) => m.text)).toEqual(["hey", "yo"]);
    expect(match.messages.every((m) => m.id.startsWith("msg_"))).toBe(true);
  });

  it("abandons only the session's active matches", () => {
    const store = makeStore();
    const mine = makeMatch(store, "s1");
    const theirs = makeMatch(store, "s2");
    store.abandonActiveMatches("s1");
    expect(mine.abandoned).toBe(true);
    expect(mine.endsAt).toBeLessThanOrEqual(Date.now());
    expect(theirs.abandoned).toBeUndefined();
  });

  it("does not abandon an already voted match", () => {
    const store = makeStore();
    const match = makeMatch(store, "s1");
    match.voted = true;
    store.abandonActiveMatches("s1");
    expect(match.abandoned).toBeUndefined();
  });
});

describe("MemoryStore leaderboard", () => {
  it("excludes sessions with no games and shadow-banned players", () => {
    const store = makeStore();
    const a = store.getOrCreateSession("a", "GB");
    a.games = 4;
    a.rating = 1100;
    const banned = store.getOrCreateSession("banned", "GB");
    banned.games = 9;
    banned.rating = 2000;
    banned.shadowBanned = true;
    store.getOrCreateSession("idle", "GB");

    const board = store.leaderboard("global");
    expect(board.map((e) => e.handle)).toEqual([a.handle]);
  });

  it("filters by country and ranks by rating", () => {
    const store = makeStore();
    const gb = store.getOrCreateSession("gb", "GB");
    gb.games = 2;
    gb.rating = 1050;
    const us = store.getOrCreateSession("us", "US");
    us.games = 2;
    us.rating = 1200;

    expect(store.leaderboard("global").map((e) => e.rating)).toEqual([1200, 1050]);
    expect(store.leaderboard("country", "GB").map((e) => e.handle)).toEqual([gb.handle]);
    expect(store.leaderboard("country", "GB")[0].rank).toBe(1);
  });

  it("ranks weekly by points before rating", () => {
    const store = makeStore();
    const a = store.getOrCreateSession("a", "GB");
    a.games = 1;
    a.rating = 1300;
    a.weeklyPoints = 10;
    const b = store.getOrCreateSession("b", "GB");
    b.games = 1;
    b.rating = 900;
    b.weeklyPoints = 400;

    expect(store.leaderboard("weekly")[0].handle).toBe(b.handle);
  });
});

describe("MemoryStore analytics", () => {
  it("aggregates accuracy, personas, tells, and difficulty", () => {
    const store = makeStore();
    store.recordVote({
      matchId: "m1",
      sessionId: "s1",
      guess: "ai",
      confidence: 90,
      truth: "bot",
      correct: true,
      points: 90,
      ratingDelta: 12,
      personaKey: "guarded:medium",
      archetype: "guarded",
      difficulty: "medium",
      detectionMs: 20_000,
      tells: [tell],
      country: "GB",
      at: Date.now(),
    });
    store.recordVote({
      matchId: "m2",
      sessionId: "s1",
      guess: "human",
      confidence: 60,
      truth: "bot",
      correct: false,
      points: -30,
      ratingDelta: -8,
      personaKey: "guarded:medium",
      archetype: "guarded",
      difficulty: "medium",
      detectionMs: 40_000,
      tells: [tell],
      country: "GB",
      at: Date.now(),
    });

    const a = store.analytics();
    expect(a.totalVotes).toBe(2);
    expect(a.overallAccuracy).toBe(0.5);
    expect(a.avgDetectionMs).toBe(30_000);
    expect(a.personas[0]).toMatchObject({ key: "guarded:medium", games: 2, fooledRate: 0.5 });
    expect(a.tells[0]).toMatchObject({ id: "fast", shown: 2, guessAiRate: 0.5, aiTruthRate: 1 });
    expect(a.difficulty).toEqual([{ tier: "medium", games: 2, accuracy: 0.5 }]);
  });

  it("returns empty, honest numbers with no votes", () => {
    const store = makeStore();
    const a = store.analytics();
    expect(a.totalVotes).toBe(0);
    expect(a.overallAccuracy).toBe(0);
    expect(a.avgDetectionMs).toBe(0);
    expect(a.personas).toEqual([]);
    expect(a.tells).toEqual([]);
  });
});

describe("isoWeekKey", () => {
  it("returns an ISO week label", () => {
    expect(isoWeekKey(new Date("2026-01-01T12:00:00Z"))).toMatch(/^\d{4}-W\d{2}$/);
    expect(isoWeekKey(new Date("2026-12-16T12:00:00Z"))).toBe("2026-W51");
  });
});
