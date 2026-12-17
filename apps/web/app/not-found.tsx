import Link from "next/link";
import { AiCharacter, HumanCharacter } from "@/components/brand/Characters";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-5 py-20 text-center sm:py-28">
      <div className="flex items-end">
        <HumanCharacter mood="sad" className="h-24 w-24" />
        <span className="mb-8 font-display text-2xl font-bold text-muted">?</span>
        <AiCharacter mood="surprised" className="h-24 w-24" />
      </div>
      <h1 className="mt-6 font-display text-4xl font-bold tracking-tight">Nothing here.</h1>
      <p className="mt-2 text-sm text-muted">Maybe it was a bot. Maybe it was a typo.</p>
      <Link href="/" className="tap mt-6 rounded-full bg-ink px-6 py-3 text-sm font-semibold text-paper">
        Back to the game
      </Link>
    </div>
  );
}
