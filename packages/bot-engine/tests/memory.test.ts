import { describe, expect, it } from "vitest";
import { ConversationMemory } from "../src/memory";

describe("ConversationMemory serialization", () => {
  it("round-trips facts and lines without sharing mutable state", () => {
    const memory = new ConversationMemory(["from Leeds", "works nights"]);
    memory.add("partner", "hey", 100);
    memory.add("player", "yo where u at", 200);

    const state = memory.serialize();
    expect(state).toEqual({
      facts: ["from Leeds", "works nights"],
      lines: [
        { role: "partner", text: "hey", at: 100 },
        { role: "player", text: "yo where u at", at: 200 },
      ],
    });

    // Mutating the original after serializing must not change the snapshot.
    memory.add("partner", "still here", 300);
    expect(state.lines).toHaveLength(2);

    const restored = ConversationMemory.fromSerialized(JSON.parse(JSON.stringify(state)));
    expect(restored.facts).toEqual(["from Leeds", "works nights"]);
    expect(restored.all()).toEqual(state.lines);
    expect(restored.partnerLines()).toEqual(["hey"]);
    expect(restored.summary()).toContain("Stranger: yo where u at");
  });

  it("restores an empty or missing snapshot safely", () => {
    expect(ConversationMemory.fromSerialized(undefined).all()).toEqual([]);
    expect(ConversationMemory.fromSerialized({ facts: [], lines: [] }).facts).toEqual([]);
  });
});
