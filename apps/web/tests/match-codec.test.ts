import { describe, expect, it } from "vitest";
import { ConversationMemory, createPersona } from "@hoa/bot-engine";
import { ROUND_MS } from "@hoa/shared";
import {
  applyMatchProgress,
  hydrateMatch,
  isMemoryState,
  serializeMatch,
  toMemoryState,
  type SerializedMatch,
} from "../lib/match-codec";
import { MemoryStore } from "../lib/store";

describe("match codec", () => {
  it("survives a structured-clone (JSON) boundary and keeps memory intact", () => {
    const store = new MemoryStore({ seedDemo: false });
    const persona = createPersona({ seed: 42, difficulty: "hard" });
    const memory = new ConversationMemory(persona.facts);
    const match = store.createMatch({
      sessionId: "s1",
      persona,
      partnerKind: "bot",
      difficulty: "hard",
      country: "GB",
      startedAt: 1_000,
      endsAt: 1_000 + ROUND_MS,
      memory,
    });
    store.addMessage(match.id, { side: "player", text: "where u from", at: 1_100 });
    store.addMessage(match.id, { side: "partner", text: "leeds hbu", at: 1_200 });
    match.memory.add("player", "where u from");
    match.memory.add("partner", "leeds hbu");

    const wire = JSON.parse(JSON.stringify(serializeMatch(match))) as SerializedMatch;
    const restored = hydrateMatch(wire);

    expect(restored.id).toBe(match.id);
    expect(restored.persona).toEqual(persona);
    expect(restored.messages).toHaveLength(2);
    expect(restored.memory).toBeInstanceOf(ConversationMemory);
    expect(restored.memory.summary()).toBe(match.memory.summary());
    expect(restored.memory.partnerLines()).toEqual(["leeds hbu"]);
  });

  it("converts live memory or plain state to the same snapshot", () => {
    const memory = new ConversationMemory(["works nights"]);
    memory.add("player", "yo", 5);
    expect(isMemoryState(memory)).toBe(false);
    const state = toMemoryState(memory);
    expect(isMemoryState(state)).toBe(true);
    expect(toMemoryState(state)).toBe(state);
    expect(state).toEqual({ facts: ["works nights"], lines: [{ role: "player", text: "yo", at: 5 }] });
  });

  it("applies memory, cached turns and unique adversarial categories", () => {
    const store = new MemoryStore({ seedDemo: false });
    const match = store.createMatch({
      sessionId: "s1",
      partnerKind: "bot",
      difficulty: "hard",
      country: "GB",
      startedAt: 1,
      endsAt: 2,
      memory: new ConversationMemory([]),
    });
    const memory = match.memory.serialize();
    memory.lines.push({ role: "partner", text: "heyy", at: 10 });
    applyMatchProgress(match, {
      memory,
      turnCache: { clientId: "c1", messages: [{ text: "heyy", latency: { beforeMs: 0, segments: [], totalMs: 10 } }] },
      adversarial: ["prompt_injection", "prompt_injection"],
    });

    expect(match.memory.summary()).toContain("heyy");
    expect(match.turnCache?.c1?.[0]?.text).toBe("heyy");
    expect(match.adversarial).toEqual(["prompt_injection"]);
  });
});
