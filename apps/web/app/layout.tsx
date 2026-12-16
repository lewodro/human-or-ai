import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { AgeGate } from "@/components/AgeGate";
import { Nav } from "@/components/Nav";

export const metadata: Metadata = {
  title: "Human or AI",
  description: "90 seconds. One stranger. Human or machine? Chat, guess, and climb the leaderboard.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <AgeGate>
          <Nav />
          <main className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">{children}</main>
          <footer className="relative z-10 mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-4 pb-8 text-[11px] text-muted sm:px-6">
            <span>human_or_ai v0.1 · some partners are AI · 18+</span>
            <span className="flex gap-4">
              <Link className="hover:text-fg" href="/terms">
                terms
              </Link>
              <a className="hover:text-fg" href="https://github.com/lewodro/human-or-ai" target="_blank" rel="noreferrer">
                source
              </a>
            </span>
          </footer>
        </AgeGate>
      </body>
    </html>
  );
}
