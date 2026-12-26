import { beforeAll, describe, expect, it } from "vitest";
import { ROUND_MS, type Tell } from "@hoa/shared";
import { ConversationMemory } from "@hoa/bot-engine";

process.env.SEED_DEMO = "false";

let storeMod: typeof import("../lib/store");

beforeAll(async () => {
  storeMod = await import("../lib/store");
});

function makeStore() {
  return new storeMod.MemoryStore();
}

function makeMatch(store: InstanceType<typeof storeMod.MemoryStore>, sessionId: string) {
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
    expect(session.weekKey).toBe(storeMod.isoWeekKey());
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

describe("MemoryStore.castVote", () => {
  it("scores a bot vote once and writes match, session, reveal and logs", () => {
    const store = makeStore();
    store.getOrCreateSession("s1", "GB");
    const match = makeMatch(store, "s1");
    store.addMessage(match.id, { side: "partner", text: "sup fr" });

    const first = store.castVote({ matchId: match.id, sessionId: "s1", guess: "ai", confidence: 80 });
    expect(first.status).toBe("ok");
    if (first.status !== "ok") return;
    expect(first.reveal.correct).toBe(true);
    expect(first.reveal.truth).toBe("bot");
    expect(first.reveal.streak).toBe(1);
    expect(first.reveal.shareText).toContain("called it");
    expect(first.reveal.tells.length).toBeGreaterThan(0);

    const session = store.getSession("s1")!;
    expect(session.games).toBe(1);
    expect(session.wins).toBe(1);
    expect(session.recent).toEqual([true]);
    expect(match.voted).toBe(true);
    expect(match.reveal?.correct).toBe(true);
    expect(store.votes).toHaveLength(1);
    expect(store.events.some((e) => e.name === "vote_cast")).toBe(true);

    const again = store.castVote({ matchId: match.id, sessionId: "s1", guess: "ai", confidence: 80 });
    expect(again.status).toBe("already_voted");
    expect(store.votes).toHaveLength(1);
    expect(store.getSession("s1")!.games).toBe(1);
  });

  it("handles a wrong guess, unknown match and abandoned match", () => {
    const store = makeStore();
    expect(store.castVote({ matchId: "nope", sessionId: "s1", guess: "ai", confidence: 80 }).status).toBe("not_found");

    const match = makeMatch(store, "s1");
    store.abandonActiveMatches("s1");
    expect(store.castVote({ matchId: match.id, sessionId: "s1", guess: "ai", confidence: 80 }).status).toBe("abandoned");

    const live = makeMatch(store, "s2");
    const wrong = store.castVote({ matchId: live.id, sessionId: "s2", guess: "human", confidence: 60 });
    expect(wrong.status).toBe("ok");
    if (wrong.status === "ok") {
      expect(wrong.reveal.correct).toBe(false);
      expect(wrong.reveal.shareText).toContain("got fooled");
    }
    expect(store.getSession("s2")!.streak).toBe(0);
  });

  it("updates both humans' reveals and Elo in a human match", () => {
    const store = makeStore();
    store.getOrCreateSession("a", "GB");
    store.getOrCreateSession("b", "DE");
    const match = store.createHumanMatch({ sessionA: "a", sessionB: "b", country: "GB" });
    match.startedAt = Date.now() - 20_000;

    const voteA = store.castVote({ matchId: match.id, sessionId: "a", guess: "human", confidence: 75 });
    expect(voteA.status).toBe("ok");
    if (voteA.status !== "ok") return;
    expect(voteA.reveal.correct).toBe(true);
    expect(voteA.reveal.ratingDelta).toBeGreaterThan(0);
    expect(store.getSession("a")!.rating).toBe(1000 + voteA.reveal.ratingDelta);
    expect(store.getSession("b")!.rating).toBeLessThan(1000);
    expect(match.reveals?.a?.correct).toBe(true);
    expect(match.reveals?.b).toBeUndefined();

    expect(store.castVote({ matchId: match.id, sessionId: "a", guess: "human", confidence: 75 }).status).toBe("already_voted");
    const voteB = store.castVote({ matchId: match.id, sessionId: "b", guess: "ai", confidence: 60 });
    expect(voteB.status).toBe("ok");
    if (voteB.status === "ok") expect(voteB.reveal.correct).toBe(false);
    expect(store.castVote({ matchId: match.id, sessionId: "intruder", guess: "human", confidence: 50 }).status).toBe("not_found");
  });

  it("flags repeated instant high-confidence votes as shadow-banned", () => {
    const store = makeStore();
    for (let i = 0; i < 2; i++) {
      const match = store.createMatch({
        sessionId: "s1",
        partnerKind: "bot",
        difficulty: "hard",
        country: "GB",
        startedAt: Date.now(),
        endsAt: Date.now() + ROUND_MS,
        memory: new ConversationMemory([]),
      });
      const res = store.castVote({ matchId: match.id, sessionId: "s1", guess: "ai", confidence: 95 });
      expect(res.status).toBe("ok");
    }
    const session = store.getSession("s1")!;
    expect(session.fastVotes).toBe(2);
    expect(session.shadowBanned).toBe(true);
    expect(store.leaderboard("global").some((e) => e.handle === session.handle)).toBe(false);
  });
});

describe("isoWeekKey", () => {
  it("returns an ISO week label", () => {
    expect(storeMod.isoWeekKey(new Date("2026-01-01T12:00:00Z"))).toMatch(/^\d{4}-W\d{2}$/);
    expect(storeMod.isoWeekKey(new Date("2026-12-16T12:00:00Z"))).toBe("2026-W51");
  });
});

describe("MemoryStore human matchmaking queue", () => {
  it("pairs a waiting human with the next person who joins", () => {
    const store = makeStore();
    const t0 = 1_000_000;
    store.getOrCreateSession("a", "GB");
    store.getOrCreateSession("b", "DE");

    const first = store.joinQueue({ sessionId: "a", now: t0 });
    expect(first.status).toBe("waiting");
    if (first.status !== "waiting") return;
    expect(first.waitMs).toBe(4_000);

    const second = store.joinQueue({ sessionId: "b", now: t0 + 1_500 });
    expect(second.status).toBe("matched");
    if (second.status !== "matched") return;
    expect(second.match.partnerKind).toBe("human");
    expect(second.match.participants).toEqual(["a", "b"]);
    expect(second.match.persona).toBeUndefined();
    expect(second.match.endsAt - second.match.startedAt).toBe(ROUND_MS);

    const polled = store.pollQueue({ ticket: first.ticket, sessionId: "a", now: t0 + 1_600 });
    expect(polled.status).toBe("matched");
    if (polled.status === "matched") expect(polled.match.id).toBe(second.match.id);

    // The first waiter's ticket is one-shot.
    expect(store.pollQueue({ ticket: first.ticket, sessionId: "a", now: t0 + 1_700 }).status).toBe("timeout");
  });

  it("keeps a late pairing discoverable for the full 60s after matching", () => {
    const store = makeStore();
    const t0 = 5_000_000;
    store.getOrCreateSession("a", "GB");
    store.getOrCreateSession("b", "DE");
    const a = store.joinQueue({ sessionId: "a", now: t0 });
    if (a.status !== "waiting") throw new Error("expected waiting");
    // b joins just inside a's 4s wait window, so the pairing happens ~t0 + 3.9s.
    const b = store.joinQueue({ sessionId: "b", now: t0 + 3_900 });
    expect(b.status).toBe("matched");
    // Polling 61s after a joined is >60s from joinedAt, but only 57.1s after the pairing.
    const polled = store.pollQueue({ ticket: a.ticket, sessionId: "a", now: t0 + 61_000 });
    expect(polled.status).toBe("matched");
    if (polled.status === "matched" && b.status === "matched") expect(polled.match.id).toBe(b.match.id);
  });

  it("times out a lone waiter and never pairs two expired tickets", () => {
    const store = makeStore();
    const t0 = 2_000_000;
    const a = store.joinQueue({ sessionId: "a", now: t0 });
    if (a.status !== "waiting") throw new Error("expected waiting");

    expect(store.pollQueue({ ticket: a.ticket, sessionId: "a", now: t0 + 4_000 }).status).toBe("timeout");
    const b = store.joinQueue({ sessionId: "b", now: t0 + 4_100 });
    expect(b.status).toBe("waiting");
  });

  it("rejects polls and leaves from another session", () => {
    const store = makeStore();
    const a = store.joinQueue({ sessionId: "a", now: 3_000_000 });
    if (a.status !== "waiting") throw new Error("expected waiting");
    expect(store.pollQueue({ ticket: a.ticket, sessionId: "intruder", now: 3_000_100 }).status).toBe("timeout");
    expect(store.leaveQueue(a.ticket, "intruder")).toBe(false);
    expect(store.leaveQueue(a.ticket, "a")).toBe(true);
    expect(store.pollQueue({ ticket: a.ticket, sessionId: "a", now: 3_000_200 }).status).toBe("timeout");
  });

  it("keeps only one waiting ticket per session and drops it on abandon", () => {
    const store = makeStore();
    const first = store.joinQueue({ sessionId: "a", now: 4_000_000 });
    const second = store.joinQueue({ sessionId: "a", now: 4_000_200 });
    if (first.status !== "waiting" || second.status !== "waiting") throw new Error("expected waiting");
    expect(store.pollQueue({ ticket: first.ticket, sessionId: "a", now: 4_000_300 }).status).toBe("timeout");
    expect(store.pollQueue({ ticket: second.ticket, sessionId: "a", now: 4_000_300 }).status).toBe("waiting");

    store.abandonActiveMatches("a");
    expect(store.pollQueue({ ticket: second.ticket, sessionId: "a", now: 4_000_400 }).status).toBe("timeout");
  });
});

describe("MemoryStore human matches", () => {
  function setup() {
    const store = makeStore();
    const now = Date.now();
    const match = store.createHumanMatch({
      sessionA: "a",
      sessionB: "b",
      country: "GB",
      startedAt: now,
      endsAt: now + ROUND_MS,
    });
    return { store, match, now };
  }

  it("maps messages into each viewer's own perspective", () => {
    const { store, match, now } = setup();
    store.addMessage(match.id, { side: "player", text: "hi where u from", senderId: "a", clientId: "c1", at: now + 100 });
    store.addMessage(match.id, { side: "player", text: "london u", senderId: "b", clientId: "c2", at: now + 900 });
    expect(storeMod.matchMessagesFor(match, "a").map((m) => [m.side, m.text])).toEqual([
      ["player", "hi where u from"],
      ["partner", "london u"],
    ]);
    expect(storeMod.matchMessagesFor(match, "b").map((m) => [m.side, m.text])).toEqual([
      ["partner", "hi where u from"],
      ["player", "london u"],
    ]);
    expect(storeMod.humanPartnerMessages(match, "a").map((m) => m.text)).toEqual(["london u"]);
    expect(storeMod.isParticipant(match, "a")).toBe(true);
    expect(storeMod.isParticipant(match, "c")).toBe(false);
    expect(storeMod.otherParticipant(match, "a")).toBe("b");
  });

  it("tracks typing per participant", () => {
    const { store, match, now } = setup();
    store.setTyping(match.id, "b", now + 3_000);
    expect(storeMod.partnerTyping(match, "a", now + 1_000)).toBe(true);
    expect(storeMod.partnerTyping(match, "a", now + 4_000)).toBe(false);
    expect(storeMod.partnerTyping(match, "b", now + 1_000)).toBe(false);
  });

  it("keeps votes and reveals per participant", () => {
    const { store, match, now } = setup();
    expect(storeMod.hasVoted(match, "a")).toBe(false);
    match.humanVotes = { a: { guess: "human", confidence: 80, at: now + 10_000 } };
    match.reveals = {
      a: { matchId: match.id, truth: "human", tells: [], guess: "human", confidence: 80, correct: true, points: 80, streak: 1, streakMultiplier: 1, ratingBefore: 1000, ratingAfter: 1016, ratingDelta: 16, shareText: "x" },
    };
    expect(storeMod.hasVoted(match, "a")).toBe(true);
    expect(storeMod.hasVoted(match, "b")).toBe(false);
    expect(storeMod.matchReveal(match, "a")?.correct).toBe(true);
    expect(storeMod.matchReveal(match, "b")).toBeNull();
  });

  it("marks the match abandoned for both players when one leaves", () => {
    const { store, match, now } = setup();
    store.abandonActiveMatches("a");
    expect(storeMod.isAbandonedFor(match, "a")).toBe(true);
    expect(storeMod.isAbandonedFor(match, "b")).toBe(true);
    expect(match.abandonedBy).toEqual(["a"]);
    expect(match.endsAt).toBeLessThanOrEqual(now + ROUND_MS);
    expect(match.partnerKind).toBe("human");
  });

  it("does not abandon a human match the session already voted in", () => {
    const { store, match, now } = setup();
    match.humanVotes = { a: { guess: "human", confidence: 70, at: now + 5_000 } };
    store.abandonActiveMatches("a");
    expect(match.abandonedBy).toEqual([]);
  });
});

describe("MemoryStore.takeAiTurn (paid-model spend cap)", () => {
  it("caps calls per UTC day and resets on the next UTC day", () => {
    const store = makeStore();
    const day1 = Date.UTC(2026, 11, 25, 12, 0, 0);
    expect(store.takeAiTurn(2, day1)).toBe(true);
    expect(store.takeAiTurn(2, day1 + 60_000)).toBe(true);
    expect(store.takeAiTurn(2, day1 + 120_000)).toBe(false);
    expect(store.takeAiTurn(2, day1 + 180_000)).toBe(false);
    const day2 = Date.UTC(2026, 11, 26, 0, 1, 0);
    expect(store.takeAiTurn(2, day2)).toBe(true);
    expect(store.aiTurns.get("2026-12-25")).toBe(2);
    expect(store.aiTurns.get("2026-12-26")).toBe(1);
  });
});
