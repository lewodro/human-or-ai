import type { Metadata } from "next";
import { SharedResultView } from "@/components/share/SharedResultView";
import { shareHook, sharedPath, shareVerdict, sharedFromQuery, sharedToQuery } from "@/lib/viral";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "https://humanorai.pages.dev").replace(/\/+$/, "");

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const result = sharedFromQuery(await searchParams);
  if (!result) {
    const title = "Someone thinks you can't tell who's real";
    const description = "60 seconds with one anonymous stranger. Then guess: human or AI? Free to play, no account needed.";
    return {
      metadataBase: new URL(APP_URL),
      title,
      description,
      openGraph: {
        type: "website",
        siteName: "Human or AI",
        title,
        description,
        images: [{ url: "/api/og", width: 1200, height: 630, alt: "Human or AI? Can you tell who's real?" }],
      },
      twitter: { card: "summary_large_image", title, description, images: ["/api/og"] },
      robots: { index: false, follow: true },
    };
  }

  const hook = shareHook(result);
  const verdict = shareVerdict(result);
  const title = hook;
  const description = result.partnerLine
    ? `“${result.partnerLine}” was their last message. ${verdict} Can you tell who's real? 60 seconds, one stranger, free to play.`
    : `${verdict} Can you tell who's real? 60 seconds with one anonymous stranger. Free to play, no account needed.`;
  const image = {
    url: `/api/og?${sharedToQuery(result)}`,
    width: 1200,
    height: 630,
    alt: `${hook} ${verdict}`,
  };

  return {
    metadataBase: new URL(APP_URL),
    title,
    description,
    alternates: { canonical: `${APP_URL}${sharedPath(result)}` },
    openGraph: {
      type: "website",
      url: `${APP_URL}${sharedPath(result)}`,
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
