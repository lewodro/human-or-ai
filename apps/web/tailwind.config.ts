import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#07090c",
        panel: "#0d1117",
        line: "#1c2632",
        fg: "#d7e2ea",
        muted: "#7d8b96",
        neon: "#5ef2a0",
        amber: "#ffc857",
        danger: "#ff5d73",
        violet: "#a78bfa",
      },
      fontFamily: {
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Monaco", "Consolas", "monospace"],
      },
      animation: {
        blink: "blink 1s step-end infinite",
        pulseDot: "pulseDot 1.2s ease-in-out infinite",
      },
      keyframes: {
        blink: { "0%, 100%": { opacity: "1" }, "50%": { opacity: "0" } },
        pulseDot: { "0%, 100%": { opacity: "0.25" }, "50%": { opacity: "1" } },
      },
    },
  },
  plugins: [],
};

export default config;
