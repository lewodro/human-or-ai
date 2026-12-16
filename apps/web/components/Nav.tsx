import Link from "next/link";

export function Nav() {
  return (
    <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
      <Link href="/" className="group flex items-center gap-2 text-sm font-semibold tracking-tight">
        <span className="inline-block h-2 w-2 rounded-full bg-neon shadow-[0_0_12px_rgba(94,242,160,0.8)]" />
        <span className="text-fg group-hover:text-neon">human_or_ai</span>
        <span className="animate-blink text-neon">_</span>
      </Link>
      <nav className="flex items-center gap-1 text-xs sm:gap-2">
        <Link className="rounded px-2 py-1.5 text-muted hover:bg-white/5 hover:text-fg" href="/play">
          play
        </Link>
        <Link className="rounded px-2 py-1.5 text-muted hover:bg-white/5 hover:text-fg" href="/leaderboard">
          leaderboard
        </Link>
        <Link className="hidden rounded px-2 py-1.5 text-muted hover:bg-white/5 hover:text-fg sm:block" href="/admin/analytics">
          analytics
        </Link>
        <Link className="rounded border border-line px-2.5 py-1.5 text-muted hover:border-muted hover:text-fg" href="/terms">
          terms
        </Link>
      </nav>
    </header>
  );
}
