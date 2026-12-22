import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@hoa/shared", "@hoa/bot-engine", "@hoa/db"],
  devIndicators: false,
};

export default nextConfig;

// Enable Cloudflare bindings (AI, etc.) during `next dev` only. Calling this during
// `next build` tries to open a remote proxy and needs Cloudflare credentials.
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
if (process.env.NODE_ENV === "development") initOpenNextCloudflareForDev();
