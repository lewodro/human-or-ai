import { describe, expect, it } from "vitest";
import {
  MAX_SHARE_LINE,
  cleanLine,
  isCorrect,
  resultShareText,
  shareBadge,
  shareHook,
  shareLead,
  shareVerdict,
  sharedFromQuery,
  sharedFromReveal,
  sharedPath,
  sharedToQuery,
  sharedUrl,
  xShareIntentUrl,
  xShareText,
  type SharedResult,
} from "../lib/viral";

const fooled: SharedResult = {
  truth: "ai",
  guess: "human",
  confidence: 90,
  points: -64,
  streak: 0,
  ratingDelta: -21,
  accuracy: 42,
  partnerLine: "florida wbu",
  playerLine: "where u from",
};

const calledIt: SharedResult = {
  truth: "human",
  guess: "human",
  confidence: 85,
  points: 110,
  streak: 3,
  ratingDelta: 18,
  accuracy: 71,
  partnerLine: "hbu",
  playerLine: "u good?",
};

describe("shared result links", () => {
  it("round-trips through the query string", () => {
    const decoded = sharedFromQuery(new URLSearchParams(sharedToQuery(fooled)));
    expect(decoded).toEqual(fooled);
    const minimal: SharedResult = {
      truth: "human",
      guess: "ai",
      confidence: 50,
      points: 0,
      streak: 0,
      ratingDelta: 0,
    };
    const params = new URLSearchParams(sharedToQuery(minimal));
    expect([...params.keys()]).toEqual(["t", "g", "c"]);
    expect(sharedFromQuery(params)).toEqual(minimal);
  });

  it("reads Next.js searchParams objects, including array values", () => {
    expect(sharedFromQuery({ t: ["ai"], g: ["human"], c: "90", pl: "florida wbu" })).toEqual({
      truth: "ai",
      guess: "human",
      confidence: 90,
      points: 0,
      streak: 0,
      ratingDelta: 0,
      partnerLine: "florida wbu",
    });
  });

  it("treats a missing or forged link as invalid instead of rendering junk", () => {
    expect(sharedFromQuery(new URLSearchParams(""))).toBeNull();
    expect(sharedFromQuery(new URLSearchParams("t=ai"))).toBeNull();
    expect(sharedFromQuery(new URLSearchParams("t=robot&g=human"))).toBeNull();
    expect(sharedFromQuery(new URLSearchParams("t=ai&g=bot"))).toBeNull();
    expect(sharedFromQuery(new URLSearchParams("t=<script>&g=ai"))).toBeNull();
  });

  it("clamps numbers and keeps lines short, clean and emoji-safe", () => {
    const decoded = sharedFromQuery(
      new URLSearchParams({
        t: "ai",
        g: "human",
        c: "999",
        p: "-99999",
        s: "-4",
        d: "nope",
        a: "250",
        pl: `  ${"a".repeat(400)}  `,
        yl: "line one\nline two\u0000\u200b 😭",
      }),
    );
    expect(decoded).not.toBeNull();
    expect(decoded!.confidence).toBe(100);
    expect(decoded!.points).toBe(-1000);
    expect(decoded!.streak).toBe(0);
    expect(decoded!.ratingDelta).toBe(0);
    expect(decoded!.accuracy).toBe(100);
    expect(decoded!.partnerLine!.length).toBe(MAX_SHARE_LINE);
    expect(decoded!.partnerLine!.endsWith("…")).toBe(true);
    expect(decoded!.playerLine).toBe("line one line two 😭");
  });

  it("cleans individual lines without touching normal text", () => {
    expect(cleanLine("  hi   there  ")).toBe("hi there");
    expect(cleanLine("   ")).toBeUndefined();
    expect(cleanLine(undefined)).toBeUndefined();
    expect(cleanLine("new\nline")).toBe("new line");
    expect(cleanLine("x".repeat(20), 10)).toBe("xxxxxxxxx…");
  });

  it("maps a reveal payload into a shared result", () => {
    const shared = sharedFromReveal(
      {
        truth: "bot",
        guess: "human",
        confidence: 90,
        points: -64,
        streak: 0,
        ratingDelta: -12,
        accuracy: 0.456,
      },
      { partnerLine: "  florida   wbu ", playerLine: "where u from" },
    );
    expect(shared).toEqual({
      truth: "ai",
      guess: "human",
      confidence: 90,
      points: -64,
      streak: 0,
      ratingDelta: -12,
      accuracy: 46,
      partnerLine: "florida wbu",
      playerLine: "where u from",
    });
    expect(sharedFromReveal({ truth: "human", guess: "human", confidence: 70, points: 70, streak: 1, ratingDelta: 5 }).truth).toBe("human");
  });

  it("builds the /r path and absolute url", () => {
    const path = sharedPath(fooled);
    expect(path.startsWith("/r?")).toBe(true);
    expect(sharedUrl(fooled, "https://humanorai.pages.dev/")).toBe(`https://humanorai.pages.dev${path}`);
  });
});

describe("share copy", () => {
  it("writes the viral hook for wrong and right guesses", () => {
    expect(shareLead(fooled)).toBe("I was 90% sure it was human.");
    expect(shareHook(fooled)).toBe("I was 90% sure it was human. It was AI.");
    expect(shareVerdict(fooled)).toBe("IT WAS AI.");
    expect(shareBadge(fooled)).toBe("GOT FOOLED");
    expect(isCorrect(fooled)).toBe(false);

    expect(shareHook({ ...fooled, truth: "human", guess: "ai", confidence: 80 })).toBe(
      "I was 80% sure it was AI. It was a human.",
    );
    expect(shareHook(calledIt)).toBe("I was 85% sure it was human. Called it.");
    expect(shareVerdict(calledIt)).toBe("IT WAS HUMAN.");
    expect(shareBadge(calledIt)).toBe("CALLED IT");
    expect(isCorrect(calledIt)).toBe(true);
  });

  it("leads with the quote and stays under the tweet limit even with a max-length line", () => {
    const text = xShareText(fooled);
    expect(text).toBe(
      [
        "I was 90% sure it was human. It was AI.",
        "",
        'Their last message: "florida wbu"',
        "",
        "-64 pts · rating -21",
        "",
        "Can you tell who's real? 60 seconds, one stranger.",
      ].join("\n"),
    );
    // X counts a link as 23 characters regardless of its real length.
    const long = xShareText({ ...fooled, partnerLine: "😭 ".repeat(200), streak: 42 });
    expect(long.length + 23).toBeLessThanOrEqual(280);
    expect(long).toContain("42 streak");
    // No URL inside the tweet body — it goes in X's `url` param so the card unfurls.
    expect(text).not.toMatch(/https?:\/\//);
  });

  it("omits the quote and score lines when there is nothing to say", () => {
    const bare: SharedResult = { truth: "human", guess: "ai", confidence: 55, points: 0, streak: 1, ratingDelta: 0 };
    expect(xShareText(bare)).toBe(
      "I was 55% sure it was AI. It was a human.\n\nCan you tell who's real? 60 seconds, one stranger.",
    );
  });

  it("includes the link for copy / native share", () => {
    const url = "https://humanorai.pages.dev/r?t=ai&g=human&c=90";
    expect(resultShareText(fooled, url)).toBe(`${xShareText(fooled)}\n\n${url}`);
  });

  it("builds an X intent with separate text and url params", () => {
    const url = sharedUrl(fooled, "https://humanorai.pages.dev");
    const intent = xShareIntentUrl(fooled, url);
    const parsed = new URL(intent);
    expect(parsed.origin + parsed.pathname).toBe("https://twitter.com/intent/tweet");
    expect(parsed.searchParams.get("text")).toBe(xShareText(fooled));
    expect(parsed.searchParams.get("url")).toBe(url);
  });
});
