import type { RevealPayload } from "@hoa/shared";

const FALLBACK_URL = "https://humanorai.pages.dev";

export function appUrl(): string {
  if (typeof window === "undefined") return FALLBACK_URL;
  const { hostname, origin } = window.location;
  return hostname === "localhost" || hostname === "127.0.0.1" ? FALLBACK_URL : origin;
}

export function resultText(reveal: RevealPayload): string {
  const guessed = reveal.guess === "ai" ? "an AI" : "a human";
  const truth = reveal.truth === "bot" ? "AI" : "a human";
  return `I was ${reveal.confidence}% sure I was talking to ${guessed}.\n\nIt was ${truth}.\n\nCan you tell the difference?\n${appUrl()}`;
}

export async function shareResult(reveal: RevealPayload): Promise<"shared" | "copied" | "unsupported"> {
  const text = resultText(reveal);
  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share({ title: "Human or AI?", text, url: appUrl() });
      return "shared";
    } catch {
      return "unsupported";
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "unsupported";
  }
}

export function xIntentUrl(reveal: RevealPayload): string {
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(resultText(reveal))}`;
}
