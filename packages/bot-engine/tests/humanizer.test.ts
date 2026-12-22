import { describe, expect, it } from "vitest";
import { Rng } from "../src/rng";
import { createPersona } from "../src/persona";
import { humanize, sanitize, capWords } from "../src/humanizer";
import { incomingTone } from "../src/replyStyle";

function persona(seed = 7, difficulty: "easy" | "medium" | "hard" = "hard") {
  return createPersona({ seed, difficulty });
}

describe("humanizer", () => {
  it("strips markdown, bullets and code fences", () => {
    const clean = sanitize("**Sure!** Here you go:\n```js\nconsole.log(1)\n```\n- one\n- two");
    expect(clean).not.toContain("```");
    expect(clean).not.toContain("**");
    expect(clean).not.toContain("- one");
  });

  it("never leaks AI language", () => {
    const p = persona();
    const out = humanize("As an AI language model, I cannot have feelings.", p, new Rng(1));
    expect(out.messages.join(" ").toLowerCase()).not.toContain("language model");
    expect(out.messages.join(" ").toLowerCase()).not.toContain("as an ai");
  });

  it("caps reply length", () => {
    const p = persona();
    const long = Array.from({ length: 80 }, (_, i) => `word${i}`).join(" ");
    const out = humanize(long, p, new Rng(1), { maxWords: 12 });
    expect(out.messages.join(" ").split(/\s+/).length).toBeLessThanOrEqual(12);
  });

  it("capWords keeps a complete sentence when possible", () => {
    expect(capWords("yeah that is true. but also this part is long", 6)).toBe("yeah that is true.");
  });

  it("applies typos at a high persona typo rate", () => {
    const p = persona();
    p.style.typoRate = 0.95;
    p.style.lowercase = true;
    const out = humanize("honestly i probably should have said something different", p, new Rng(3));
    expect(out.stats.typos).toBeGreaterThan(0);
  });

  it("can split a longer thought into two messages", () => {
    const p = persona(11);
    p.style.avgWords = 24;
    const results = Array.from({ length: 40 }, (_, i) =>
      humanize("honestly i think that is kind of weird, but also i get why people do it", p, new Rng(i)),
    );
    expect(results.some((r) => r.stats.split)).toBe(true);
  });

  it("never forces slang into a reply, even if a persona carries slang data", () => {
    const p = persona(7, "hard");
    p.style.slang = ["gezellig"];
    p.style.typoRate = 0;
    p.style.emojiRate = 0;
    p.style.avgWords = 5;
    for (let seed = 1; seed <= 40; seed++) {
      const out = humanize("yeah that is true", p, new Rng(seed)).messages.join(" ").toLowerCase();
      expect(out).not.toContain("gezellig");
    }
  });

  it("drops assistant-style phrases and falls back to a human line", () => {
    const p = persona(7, "hard");
    p.style.typoRate = 0;
    p.style.emojiRate = 0;
    for (const leak of [
      "How can I help you today?",
      "I'd be happy to help with that!",
      "Great question, let me explain everything.",
      "Hope this helps!",
    ]) {
      const out = humanize(leak, p, new Rng(2)).messages.join(" ").toLowerCase();
      expect(out).not.toMatch(/how can i help|happy to help|great question|hope this helps/);
      expect(out.length).toBeGreaterThan(0);
    }
  });

  it("mirrors the player's casing and punctuation when tone is provided", () => {
    const p = persona(7, "hard");
    p.style.lowercase = false;
    p.style.punctuation = "normal";
    p.style.typoRate = 0;
    p.style.emojiRate = 0;
    p.style.slang = [];

    const casual = humanize("Yeah That Is True.", p, new Rng(1), { mirror: incomingTone("hii whats up") });
    expect(casual.messages.join(" ")).toBe("yeah that is true");

    // A persona that usually lowercases still respects a player who uses normal casing.
    const lower = persona(7, "hard");
    lower.style.lowercase = true;
    lower.style.typoRate = 0;
    lower.style.emojiRate = 0;
    lower.style.slang = [];
    const proper = humanize("Hey There", lower, new Rng(2), { mirror: incomingTone("Hello, how are you?") });
    expect(proper.messages.join(" ")).toBe("Hey There");
  });

  it("lowercases when the persona texts in lowercase", () => {
    const p = persona();
    p.style.lowercase = true;
    p.style.slang = [];
    p.style.typoRate = 0;
    const out = humanize("Hello There Friend", p, new Rng(5));
    expect(out.messages.join(" ")).toBe(out.messages.join(" ").toLowerCase());
  });

  it("is deterministic for the same rng seed", () => {
    const p = persona();
    const a = humanize("hey what's up, what do you do for fun?", p, new Rng(9));
    const b = humanize("hey what's up, what do you do for fun?", p, new Rng(9));
    expect(a).toEqual(b);
  });

  it("only ever uses the crying emoji — model emojis other than 😭 are stripped", () => {
    const p = persona();
    p.style.emojiRate = 1;
    p.style.typoRate = 0;
    p.style.slang = [];
    p.style.lowercase = true;
    p.style.punctuation = "minimal";
    p.style.avgWords = 8;

    // Emojis produced by the model are removed unless they are 😭.
    const fromModel = humanize("that is actually so funny 😂✨💀", p, new Rng(1), { maxWords: 20 });
    const modelText = fromModel.messages.join(" ");
    expect(modelText).not.toMatch(/😂|✨|💀/);
    expect(modelText).toContain("so funny");
    // The humanizer still adds its own single 😭 at emojiRate 1.
    expect(modelText).toContain("😭");

    for (let seed = 1; seed <= 30; seed++) {
      const out = humanize("no way that happened 😅🙃👀😬🤣😭", p, new Rng(seed), { maxWords: 20 });
      const emojis = out.messages.join(" ").match(/\p{Extended_Pictographic}/gu) ?? [];
      expect(emojis.every((e) => e === "😭")).toBe(true);
      expect(emojis.filter((e) => e === "😭").length).toBeLessThanOrEqual(1);
    }
  });
});
