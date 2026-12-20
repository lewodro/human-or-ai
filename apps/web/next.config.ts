import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@hoa/shared", "@hoa/bot-engine", "@hoa/db"],
  devIndicators: false,
  // The OG image route reads these font files at runtime.
  outputFileTracingIncludes: {
    "/api/og": ["./assets/fonts/**/*"],
  },
};

export default nextConfig;
