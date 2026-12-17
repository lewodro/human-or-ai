import { describe, expect, it } from "vitest";
import { checkMessage, stripLinks } from "../lib/safety";

describe("checkMessage", () => {
  it("accepts a normal message and trims it", () => {
    const result = checkMessage("  hey, what's your day been like?  ");
    expect(result.ok).toBe(true);
    expect(result.text).toBe("hey, what's your day been like?");
  });

  it("rejects empty and whitespace-only messages", () => {
    expect(checkMessage("").ok).toBe(false);
    expect(checkMessage("   \n\t ").ok).toBe(false);
  });

  it("rejects messages over 280 characters", () => {
    expect(checkMessage("a".repeat(280)).ok).toBe(true);
    expect(checkMessage("a".repeat(281)).ok).toBe(false);
  });

  it("blocks abusive words regardless of case", () => {
    expect(checkMessage("you are a RETARD").ok).toBe(false);
    expect(checkMessage("kys").ok).toBe(false);
  });

  it("strips control characters instead of passing them through", () => {
    const result = checkMessage("he\u0000llo\u0007");
    expect(result.ok).toBe(true);
    expect(result.text).toBe("hello");
  });

  it("leaves ordinary punctuation and unicode alone", () => {
    const text = "ok but why 😭 — genuinely?";
    expect(checkMessage(text).text).toBe(text);
  });
});

describe("stripLinks", () => {
  it("replaces http, https, and www links", () => {
    expect(stripLinks("look https://example.com/x")).toBe("look [link removed]");
    expect(stripLinks("www.example.com")).toBe("[link removed]");
    expect(stripLinks("HTTP://EXAMPLE.COM")).toBe("[link removed]");
  });

  it("keeps the surrounding sentence", () => {
    expect(stripLinks("my site is www.foo.dev and it's cool")).toBe(
      "my site is [link removed] and it's cool",
    );
  });

  it("does not touch plain words", () => {
    expect(stripLinks("what do you do for work?")).toBe("what do you do for work?");
  });
});
