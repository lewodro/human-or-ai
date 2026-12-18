import { describe, expect, it } from "vitest";
import { HUMAN_WAIT_MS, ROUND_MS } from "../src/constants";

describe("shared constants", () => {
  it("sets a 60-second round and a short human matchmaking wait", () => {
    expect(ROUND_MS).toBe(60_000);
    expect(HUMAN_WAIT_MS).toBe(4_000);
    expect(HUMAN_WAIT_MS).toBeLessThan(ROUND_MS);
  });
});
