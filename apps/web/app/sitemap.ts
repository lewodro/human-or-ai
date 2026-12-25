import type { MetadataRoute } from "next";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://humanorai-game.pages.dev";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: `${APP_URL}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${APP_URL}/play`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${APP_URL}/leaderboard`, lastModified: now, changeFrequency: "daily", priority: 0.6 },
    { url: `${APP_URL}/insights`, lastModified: now, changeFrequency: "daily", priority: 0.5 },
    { url: `${APP_URL}/terms`, lastModified: now, changeFrequency: "monthly", priority: 0.3 },
  ];
}
