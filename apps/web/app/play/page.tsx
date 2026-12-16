import { GameClient } from "@/components/GameClient";

export const metadata = { title: "Play · Human or AI" };

export default function PlayPage() {
  return (
    <div className="pt-4 sm:pt-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="label mb-1">/play</div>
          <h1 className="text-2xl font-semibold tracking-tight">One stranger. 90 seconds.</h1>
        </div>
        <p className="max-w-md text-[11px] leading-relaxed text-muted">
          Some partners are AI. Some are people. You will not be told which during the chat.
        </p>
      </div>
      <GameClient />
    </div>
  );
}
