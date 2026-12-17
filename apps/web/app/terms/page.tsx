import { AiCharacter } from "@/components/brand/Characters";

export const metadata = { title: "Terms & safety" };

const SECTIONS = [
  {
    title: "Some partners are AI",
    body: "During any chat, your partner may be another player or an AI language model roleplaying a person. The reveal after your guess tells you which. That ambiguity is the game, not a hidden trick.",
  },
  {
    title: "You must be 18+",
    body: "This is an anonymous chat with strangers and some content may be mature or offensive. You confirm your age before playing. If someone crosses the line, report them from the chat header.",
  },
  {
    title: "No personal information",
    body: "Don't share your real name, address, phone number, workplace, or anything that could identify you. Messages are filtered, links are stripped, and chat logs are kept for at most 30 days for safety and analytics, then deleted.",
  },
  {
    title: "Conduct",
    body: "No harassment, hate, threats, doxxing, sexual content involving minors, or spam. Messages are rate-limited and filtered. Repeated abuse can get a session or IP blocked, and scripted play can be shadow-banned from leaderboards.",
  },
  {
    title: "AI limitations",
    body: "AI partners are generated in real time and can be wrong, weird, or say things their persona wouldn't. They are not people and don't have feelings. Nothing said in a chat is advice, fact, or a real relationship.",
  },
  {
    title: "Scoring & fair play",
    body: "Points and Elo ratings are computed server-side. Confidence multiplies both gains and losses. Multiple sessions to game the leaderboard, automated play, or impossible-speed guesses can be excluded from rankings.",
  },
  {
    title: "Beta service",
    body: "This is a pre-release build. Features, scores, and leaderboards may reset. The service is provided as-is without warranties. By playing you accept these terms and the 18+ age gate.",
  },
];

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-10 sm:py-14">
      <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">The fine print, in plain language</p>
      <h1 className="mt-2 font-display text-5xl font-bold leading-none tracking-tight sm:text-6xl">
        Terms &amp; safety
      </h1>
      <p className="mt-4 max-w-lg text-sm leading-relaxed text-muted">
        Human or AI is a game. Some of the strangers are machines. Here&apos;s what that means for you.
      </p>

      <div className="mt-8 flex items-center gap-4 rounded-[1.5rem] border border-line bg-ai/25 p-5">
        <AiCharacter mood="idle" className="h-16 w-16 shrink-0" animated={false} />
        <p className="text-xs leading-relaxed text-ink/75">
          <span className="font-semibold text-ink">The short version:</span> 18+, don&apos;t share personal details,
          don&apos;t be cruel, and assume your partner could be a machine. Logs are kept for at most 30 days.
        </p>
      </div>

      <div className="mt-8 border-t border-line">
        {SECTIONS.map((section, index) => (
          <section key={section.title} className="border-b border-line py-6">
            <span className="text-[10px] font-semibold tabular-nums text-faint">
              {String(index + 1).padStart(2, "0")}
            </span>
            <h2 className="mt-1 font-display text-lg font-bold">{section.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{section.body}</p>
          </section>
        ))}
      </div>

      <div className="mt-8 rounded-[1.5rem] border border-coral/30 bg-coral/10 p-5">
        <h2 className="font-display text-lg font-bold">Report something</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">
          Use the flag button in the chat header during a round. Reports are stored with the match id and reviewed. If
          you&apos;re in immediate danger, contact local emergency services.
        </p>
      </div>
    </div>
  );
}
