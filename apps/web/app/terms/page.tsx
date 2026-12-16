export const metadata = { title: "Terms · Human or AI" };

const SECTIONS = [
  {
    title: "1. Some partners are AI",
    body: "Human or AI is a guessing game. During any chat, your partner may be another player or an AI language model roleplaying a person. The reveal after your vote tells you which. This is the point of the game, not a trick beyond the rules.",
  },
  {
    title: "2. You must be 18+",
    body: "The service is for adults only. You confirm your age before playing. Chats are with strangers and may contain mature or offensive content; report anything that crosses the line.",
  },
  {
    title: "3. No personal information",
    body: "Don't share your real name, address, phone number, workplace, or anything that could identify you. Chat logs are kept for at most 30 days for safety and analytics, then deleted. Anonymous session cookies identify your browser, not you.",
  },
  {
    title: "4. Conduct",
    body: "No harassment, hate, sexual content involving minors, threats, doxxing, or spam. Messages are filtered and rate-limited. You can report a partner from the chat header. Repeated abuse can get a session or IP blocked.",
  },
  {
    title: "5. AI limitations",
    body: "AI partners are generated in real time and can be wrong, weird, or say things their persona wouldn't. They are not people and do not have feelings. Don't rely on anything said in a chat as advice, fact, or a real relationship.",
  },
  {
    title: "6. Scoring and fair play",
    body: "Points and Elo ratings are computed server-side. Scripted answers, multiple sessions to game the leaderboard, or automated play can lead to shadow-bans or removal. Confidence bets multiply both gains and losses.",
  },
  {
    title: "7. Beta service",
    body: "This is a pre-release build. Features, scores, and leaderboards may reset. The service is provided as-is without warranties. By playing you accept these terms and the 18+ age gate.",
  },
];

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-2xl pt-6 sm:pt-10">
      <div className="label mb-1">/terms</div>
      <h1 className="text-2xl font-semibold tracking-tight">Terms &amp; safety</h1>
      <p className="mt-2 text-xs text-muted">Plain-language version. Effective for the beta build.</p>

      <div className="mt-6 space-y-4">
        {SECTIONS.map((section) => (
          <section key={section.title} className="panel p-5">
            <h2 className="text-sm font-semibold text-fg">{section.title}</h2>
            <p className="mt-2 text-xs leading-relaxed text-muted">{section.body}</p>
          </section>
        ))}
      </div>

      <div className="panel mt-6 border-danger/20 p-5">
        <h2 className="text-sm font-semibold text-danger">Report something</h2>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          Use the ⚑ button in the chat header during a round. Reports are stored with the match id and reviewed.
          If you are in immediate danger, contact local emergency services.
        </p>
      </div>
    </div>
  );
}
