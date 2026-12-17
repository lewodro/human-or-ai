import { LeaderboardTabs } from "@/components/LeaderboardTabs";

export const metadata = { title: "Leaderboard" };

export default function LeaderboardPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:py-12">
      <div className="mb-7 max-w-2xl">
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">The rankings</p>
        <h1 className="mt-2 font-display text-4xl font-bold leading-none tracking-tight sm:text-6xl">
          Who can read
          <br />
          the room?
        </h1>
        <p className="mt-4 max-w-md text-sm leading-relaxed text-muted">
          Elo updates after every round. Weekly and country boards use the same anonymous session.
        </p>
      </div>
      <LeaderboardTabs />
    </div>
  );
}
