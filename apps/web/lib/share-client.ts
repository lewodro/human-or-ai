import {
  resultShareText,
  sharedPath,
  sharedUrl,
  xShareIntentUrl,
  type SharedResult,
} from "./viral";

const FALLBACK_URL = "https://humanorai-game.pages.dev";

/**
 * The public origin of this deployment. In the browser that's simply the current origin
 * (so localhost shares localhost and production shares production); on the server it's
 * `NEXT_PUBLIC_APP_URL`, falling back to the launch URL.
 */
export function appUrl(): string {
  if (typeof window !== "undefined" && window.location.origin) return window.location.origin;
  return (process.env.NEXT_PUBLIC_APP_URL ?? FALLBACK_URL).replace(/\/+$/, "");
}

/** The absolute, self-contained link to this round's share page. */
export function shareUrl(result: SharedResult): string {
  return sharedUrl(result, appUrl());
}

/** The relative `/r?…` path, useful for links inside the app. */
export function sharePath(result: SharedResult): string {
  return sharedPath(result);
}

export function resultText(result: SharedResult, url = shareUrl(result)): string {
  return resultShareText(result, url);
}

export function xIntentUrl(result: SharedResult, url = shareUrl(result)): string {
  return xShareIntentUrl(result, url);
}

export type ShareOutcome = "shared" | "copied" | "cancelled" | "unsupported";

export async function shareResult(result: SharedResult): Promise<ShareOutcome> {
  const url = shareUrl(result);
  const text = resultText(result, url);
  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      await navigator.share({ title: "Human or AI?", text, url });
      return "shared";
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return "cancelled";
      // Fall through to clipboard if the Web Share API is blocked.
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    return "unsupported";
  }
}
