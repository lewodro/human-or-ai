import Link from "next/link";
import { BrandLogo } from "../brand/Logo";

const MARQUEE = ["talk", "guess", "reveal", "repeat"];

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-24 border-t border-line">
      <div className="overflow-hidden border-b border-line py-3">
        <div className="marquee-track flex w-max items-center gap-6 whitespace-nowrap font-display text-[11px] font-semibold uppercase tracking-[0.28em] text-muted">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex items-center gap-6" aria-hidden={copy === 1}>
              {MARQUEE.map((word) => (
                <span key={word} className="flex items-center gap-6">
                  {word}
                  <span className="h-1.5 w-1.5 rounded-full bg-human" />
                </span>
              ))}
              <span className="flex items-center gap-6">
                human
                <span className="h-1.5 w-1.5 rounded-full bg-ai" />
                ai
                <span className="h-1.5 w-1.5 rounded-full bg-lime" />
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-12 sm:grid-cols-[1.5fr_1fr]">
        <div>
          <BrandLogo className="text-3xl" />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
            A tiny game about how well you can spot a person. Or a machine.
          </p>
          <p className="mt-6 text-[11px] text-faint">Some strangers are AI. That&apos;s the game. 18+.</p>
        </div>
        <div className="grid grid-cols-2 gap-8 text-sm">
          <div className="space-y-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-faint">Play</div>
            <Link className="block w-fit text-muted hover:text-ink" href="/play">
              Start a round
            </Link>
            <Link className="block w-fit text-muted hover:text-ink" href="/leaderboard">
              Leaderboard
            </Link>
            <Link className="block w-fit text-muted hover:text-ink" href="/insights">
              Insights
            </Link>
          </div>
          <div className="space-y-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-faint">About</div>
            <Link className="block w-fit text-muted hover:text-ink" href="/terms">
              Terms &amp; safety
            </Link>
            <a
              className="block w-fit text-muted hover:text-ink"
              href="https://github.com/lewodro/human-or-ai"
              target="_blank"
              rel="noreferrer"
            >
              GitHub
            </a>
          </div>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-4 text-[10px] text-faint">
        <span>© {year} human or ai</span>
        <span>built for the curious</span>
      </div>
    </footer>
  );
}
