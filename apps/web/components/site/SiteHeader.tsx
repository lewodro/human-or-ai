import Link from "next/link";
import { BrandLogo } from "../brand/Logo";
import { ThemeToggle } from "../ThemeToggle";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5">
        <Link href="/" className="tap text-[1.35rem] text-ink" aria-label="Human or AI home">
          <BrandLogo />
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Main">
          <Link
            href="/#how"
            className="tap hidden rounded-full px-3 py-2 text-[13px] font-medium text-muted hover:bg-surface-2 hover:text-ink sm:inline-flex"
          >
            How to play
          </Link>
          <Link
            href="/leaderboard"
            className="tap rounded-full px-3 py-2 text-[13px] font-medium text-muted hover:bg-surface-2 hover:text-ink"
          >
            <span className="sm:hidden">Ranks</span>
            <span className="hidden sm:inline">Leaderboard</span>
          </Link>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
