import { GameScreen } from "@/components/game/GameScreen";

export const metadata = { title: "Play" };

export default function PlayPage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-5 sm:py-6">
      <h1 className="sr-only">Play Human or AI</h1>
      <GameScreen />
    </div>
  );
}
