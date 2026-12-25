import type { Metadata } from "next";
import { headers } from "next/headers";
import { SharedResultView } from "@/components/share/SharedResultView";
import { shareHook, sharedFromQuery, sharedPath, shareVerdict, sharedToQuery } from "@/lib/viral";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const FALLBACK_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "https://humanorai-game.pages.dev").replace(/\/+$/, "");

/**
 * Production builds pin the public origin so canonical/OG URLs are stable even behind the
 * Pages front door (which proxies to workers.dev). Without NEXT_PUBLIC_APP_URL, fall back to
 * the actual request origin so local/preview hosts still work.
 */
async function requestOrigin(): Promise<string> {
  if (process.env.NEXT_PUBLIC_APP_URL) return FALLBACK_URL;
  try {
    const h = await headers();
    const forwarded = h.get("x-forwarded-host")?.split(",")[0]?.trim();
    const host = forwarded || h.get("host");
    if (!host) return FALLBACK_URL;
    const proto = h.get("x-forwarded-proto")?.split(",")[0]?.trim() ?? (host.startsWith("localhost") ? "http" : "https");
    return `${proto}://${host}`;
  } catch {
    return FALLBACK_URL;
  }
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const origin = await requestOrigin();
  const result = sharedFromQuery(await searchParams);
  if (!result) {
    const title = "Someone thinks you can't tell who's real";
    const description = "60 seconds with one anonymous stranger. Then guess: human or AI? Free to play, no account needed.";
    return {
      metadataBase: new URL(origin),
      title,
      description,
      openGraph: {
        type: "website",
        siteName: "Human or AI",
        title,
        description,
        images: [{ url: `${origin}/api/og`, width: 1200, height: 630, alt: "Human or AI? Can you tell who's real?" }],
      },
      twitter: { card: "summary_large_image", title, description, images: [`${origin}/api/og`] },
      robots: { index: false, follow: true },
    };
  }

  const hook = shareHook(result);
  const verdict = shareVerdict(result);
  const title = hook;
  const description = result.partnerLine
    ? `“${result.partnerLine}” was their last message. ${verdict} Can you tell who's real? 60 seconds, one stranger, free to play.`
    : `${verdict} Can you tell who's real? 60 seconds with one anonymous stranger. Free to play, no account needed.`;
  const path = `${origin}${sharedPath(result)}`;
  const image = {
    url: `${origin}/api/og?${sharedToQuery(result)}`,
    width: 1200,
    height: 630,
    alt: `${hook} ${verdict}`,
  };

  return {
    metadataBase: new URL(origin),
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      url: path,
      siteName: "Human or AI",
      title: hook,
      description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: hook,
      description,
      images: [image.url],
    },
    robots: { index: false, follow: true },
  };
}

export default async function SharedResultPage({ searchParams }: { searchParams: SearchParams }) {
  const result = sharedFromQuery(await searchParams);
  return <SharedResultView result={result} />;
}
