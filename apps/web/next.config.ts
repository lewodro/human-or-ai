import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@hoa/shared", "@hoa/bot-engine", "@hoa/db"],
};

export default nextConfig;
