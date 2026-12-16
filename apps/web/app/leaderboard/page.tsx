import { LeaderboardTabs } from "@/components/LeaderboardTabs";

export const metadata = { title: "Leaderboard · Human or AI" };

export default function LeaderboardPage() {
  return (
    <div className="pt-4 sm:pt-8">
      <div className="mb-5">
        <div className="label mb-1">/leaderboard</div>
        <h1 className="text-2xl font-semibold tracking-tight">Who can read the room?</h1>
        <p className="mt-1 max-w-lg text-[11px] leading-relaxed text-muted">
          Elo rating updates after every round. Weekly and country boards use the same anonymous session.
        </p>
      </div>
      <LeaderboardTabs />
    </div>
  );
}
