import { describe, expect, it } from "vitest";
import { Rng } from "../src/rng";
import { createPersona, PERSONA_TEMPLATES, personaProfileKey } from "../src/persona";

describe("persona generator", () => {
  it("is deterministic per seed", () => {
    const a = createPersona({ seed: 1234, difficulty: "hard" });
    const b = createPersona({ seed: 1234, difficulty: "hard" });
    expect(a).toEqual(b);
  });

  it("varies across seeds", () => {
    const a = createPersona({ seed: 1, difficulty: "medium" });
    const b = createPersona({ seed: 2, difficulty: "medium" });
    expect(a.archetype === b.archetype && a.age === b.age && a.job === b.job).toBe(false);
  });

  it("includes dull low-effort personas", () => {
    const archetypes = new Set(
      Array.from({ length: 200 }, (_, i) => createPersona({ seed: i, difficulty: "hard" }).archetype),
    );
    expect(archetypes.has("low-effort")).toBe(true);
    expect(archetypes.size).toBeGreaterThanOrEqual(6);
  });

  it("builds consistent, well-formed personas", () => {
    for (let seed = 0; seed < 50; seed++) {
      const p = createPersona({ seed, difficulty: "medium" });
      expect(p.age).toBeGreaterThanOrEqual(18);
      expect(p.facts.length).toBeGreaterThanOrEqual(3);
      expect(p.facts.length).toBeLessThanOrEqual(5);
      expect(p.style.avgWords).toBeGreaterThan(0);
      expect(p.wpm).toBeGreaterThan(0);
      expect(p.countryCode).toMatch(/^[A-Z]{2}$/);
      expect(personaProfileKey(p)).toBe(`${p.archetype}:medium`);
    }
  });

  it("randomly assigns a grounded regular-person situation with no forced slang", () => {
    const personas = Array.from({ length: 120 }, (_, seed) => createPersona({ seed, difficulty: "hard" }));
    expect(PERSONA_TEMPLATES.length).toBeGreaterThanOrEqual(8);
    expect(new Set(personas.map((p) => p.situation)).size).toBeGreaterThanOrEqual(8);
    for (const p of personas) {
      expect(p.situation).toBeTruthy();
      expect(p.quirks?.length ?? 0).toBeGreaterThan(0);
      expect(p.style.slang).toEqual([]);
      expect(p.facts.length).toBeGreaterThanOrEqual(3);
      const template = PERSONA_TEMPLATES.find((t) => t.situation === p.situation)!;
      expect(template.jobs).toContain(p.job);
      expect(p.age).toBeGreaterThanOrEqual(template.age[0]);
      expect(p.age).toBeLessThanOrEqual(template.age[1]);
    }
    // Voices differ, not just the facts.
    expect(new Set(personas.map((p) => p.quirks?.join("|"))).size).toBeGreaterThanOrEqual(6);
  });

  it("makes easy personas more verbose and typo-free than hard ones", () => {
    const rng = new Rng(42);
    const seed = rng.int(0, 100000);
    const easy = createPersona({ seed, difficulty: "easy" });
    const hard = createPersona({ seed, difficulty: "hard" });
    expect(easy.style.typoRate).toBeLessThanOrEqual(hard.style.typoRate);
    expect(easy.style.avgWords).toBeGreaterThanOrEqual(hard.style.avgWords);
  });
});
