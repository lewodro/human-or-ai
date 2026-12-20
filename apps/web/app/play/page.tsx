import { GameScreen } from "@/components/game/GameScreen";

export const metadata = { title: "Play" };

export default async function PlayPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const ref = Array.isArray(params.ref) ? params.ref[0] : params.ref;
  return (
    <div className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-5 sm:py-6">
      <h1 className="sr-only">Play Human or AI</h1>
      <GameScreen challenge={ref === "share" || ref === "challenge"} />
    </div>
  );
}
