import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Human or AI?",
    short_name: "Human or AI",
    description: "Chat with a stranger for 60 seconds. Then guess whether they're human or AI.",
    start_url: "/play",
    display: "standalone",
    background_color: "#F5F2EA",
    theme_color: "#F5F2EA",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
