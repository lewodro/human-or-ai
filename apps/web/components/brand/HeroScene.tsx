import { AiCharacter, HumanCharacter } from "../brand/Characters";
import { SpeechBubble } from "../ui/SpeechBubble";

export function HeroScene() {
  return (
    <div className="group relative mx-auto aspect-square w-full max-w-[480px] select-none" aria-hidden="true">
      <div className="absolute inset-[10%] rounded-full bg-surface-2/65 transition-transform duration-700 group-hover:scale-[1.03]" />

      <div className="absolute left-[-4%] top-[36%] w-[54%] transition-transform duration-700 ease-out group-hover:-translate-y-1 group-hover:rotate-[-2deg]">
        <HumanCharacter mood="curious" className="h-auto w-full" />
      </div>

      <div className="absolute right-[-1%] top-[4%] w-[47%] transition-transform duration-700 ease-out group-hover:translate-y-1 group-hover:rotate-[2deg]">
        <AiCharacter mood="idle" className="h-auto w-full" />
      </div>

      <SpeechBubble
        tone="ai"
        tail="left"
        className="absolute left-[2%] top-[10%] max-w-[185px] -rotate-2 transition-transform duration-500 group-hover:-translate-y-1"
      >
        lol idk. you?
      </SpeechBubble>

      <SpeechBubble
        tone="human"
        tail="bottom"
        className="absolute right-[1%] top-[42%] max-w-[195px] rotate-2 transition-transform duration-500 group-hover:translate-y-1"
      >
        what do you do?
      </SpeechBubble>

      <div className="absolute left-[46%] top-[62%] grid h-11 w-11 place-items-center rounded-full border border-line bg-surface font-display text-lg font-bold text-ink shadow-sm">
        ?
      </div>

      <div className="absolute bottom-[3%] left-[48%] flex items-center gap-1.5 rounded-full bg-surface px-3 py-2 shadow-sm">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted" />
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted [animation-delay:150ms]" />
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted [animation-delay:300ms]" />
      </div>
    </div>
  );
}
