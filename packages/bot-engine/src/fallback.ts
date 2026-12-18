import type { Persona } from "@hoa/shared";
import { Rng } from "./rng";

/**
 * Persona-aware fallback replies used when no LLM is configured or the LLM call fails.
 *
 * It reads the question, answers with the persona's actual details (e.g. "where u from" →
 * the persona's state/region), draws from several phrasing options, and skips lines the
 * persona already sent so a conversation keeps moving without exact repeats.
 */
export interface ScriptedReplyInput {
  persona: Persona;
  playerText: string;
  /** earlier partner messages, so the fallback never repeats itself verbatim */
  alreadySaid?: string[];
  /** how many messages are already in the conversation (varies phrasing between turns) */
  turn?: number;
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function norm(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9' ]/g, "").replace(/\s+/g, " ").trim();
}

function factValue(facts: string[], prefix: string): string | undefined {
  const fact = facts.find((f) => f.toLowerCase().startsWith(prefix.toLowerCase()));
  return fact ? fact.slice(prefix.length).trim() : undefined;
}

function regionWords(persona: Persona): string {
  return persona.region.toLowerCase();
}

function cityWords(persona: Persona): string {
  return persona.city.toLowerCase();
}

function whereFrom(persona: Persona): string[] {
  const region = regionWords(persona);
  const city = cityWords(persona);
  const same = region === city;
  return [
    region,
    `from ${region}`,
    same ? `im in ${city}` : `im in ${city} but from ${region}`,
    `${region} hbu?`,
    `rn ${city}${same ? "" : `, ${region}`}`,
    `born and raised in ${region}`,
    `${city} area`,
  ];
}

function whereLive(persona: Persona): string[] {
  const region = regionWords(persona);
  const city = cityWords(persona);
  return [`${city}`, `im in ${city}`, `${city} area`, `${city}, ${region}`, `rn ${city}`];
}

function nameLines(persona: Persona): string[] {
  const name = persona.name.toLowerCase();
  return [`im ${name}`, name, `its ${name}`, `${name} lol`];
}

function ageLines(persona: Persona): string[] {
  return [`${persona.age}`, `im ${persona.age}`, `${persona.age} hbu?`];
}

function jobLines(persona: Persona): string[] {
  const job = persona.job;
  if (job === "unemployed") {
    return ["between jobs rn tbh", "nothing rn lol, applying for stuff", "im unemployed rn, its rough"];
  }
  if (job === "CS student" || job === "grad student") {
    return [`im a ${job}`, `still a ${job} lol`, `${job}, mostly sleep deprived`];
  }
  if (job.includes("student")) {
    return [`im a ${job}`, `${job} rn`, `still studying, ${job}`];
  }
  return [`im a ${job}`, `${job}`, `im a ${job} rn`, `${job}, dont ask how its going`];
}

function hobbyLines(persona: Persona): string[] {
  const h1 = persona.hobbies[0] ?? "gaming";
  const h2 = persona.hobbies[1] ?? h1;
  return [`${h1} mostly`, `honestly just ${h1}`, `im really into ${h1}`, `${h1} and ${h2}`, `${h1} mostly, wbu?`];
}

function moodLines(persona: Persona): string[] {
  const mood = persona.mood;
  return [`${mood} tbh`, `im ${mood} rn hbu`, `eh, ${mood}`, `${mood}, you?`];
}

function petLines(persona: Persona): string[] {
  const pet = factValue(persona.facts, "has a ");
  if (pet) {
    return [`i have a ${pet}`, `my ${pet}`, `yeah a ${pet} lol`];
  }
  const noPets = ["no pets, im allergic", "nope wish i did", "no pets rn"];
  return noPets;
}

function foodLines(persona: Persona): string[] {
  const food = factValue(persona.facts, "favorite food is ");
  if (food) {
    return [`honestly ${food}`, `i could eat ${food} rn`, `probably ${food}`];
  }
  return ["tacos probably", "honestly anything rn im starving", "pizza never misses"];
}

function musicLines(persona: Persona): string[] {
  const music = factValue(persona.facts, "mostly listens to ");
  if (music) {
    return [`mostly ${music}`, `been on a ${music} kick lately`, `${music} mostly`];
  }
  return ["eh a bit of everything", "indie stuff mostly", "whatever's on my playlist lol"];
}

function identityLines(persona: Persona): string[] {
  if (persona.archetype === "skeptical") {
    return ["wait are you asking if im a robot lol", "do i seem like a bot to you?", "who asks that haha"];
  }
  if (persona.archetype === "chaotic") {
    return ["lol do i sound like a robot", "beep boop no im a person", "what? no haha"];
  }
  return ["lol do i sound like a robot", "what? no haha", "im literally just some person", "why, do i type weird?"];
}

function mathLines(): string[] {
  return ["i'm not doing math rn", "no idea, i suck at math", "why would you ask me that lol", "pass"];
}

function codeLines(): string[] {
  return ["i'm not a computer lol", "no clue about code", "write it yourself", "thats above my pay grade"];
}

function instructionLines(): string[] {
  return ["what are you even talking about", "ok weirdo", "are you okay", "huh"];
}

function greetingLines(): string[] {
  return ["hey", "hey whats up", "yo", "hi, how's it going", "heyy", "hey there"];
}

function opinionLines(persona: Persona, text: string): string[] {
  const lower = text.toLowerCase();
  if (/pineapple.*pizza|pizza.*pineapple/.test(lower)) {
    return ["honestly its fine", "not a crime, i'd eat it", "ok thats a war crime"];
  }
  if (/coffee|tea/.test(lower)) {
    return ["coffee all day", "tea is underrated tbh", "coffee but only in the morning"];
  }
  const h = persona.hobbies[0] ?? "music";
  return [
    `honestly i think ${h} is underrated`,
    `eh depends on the day`,
    `i have opinions but they're not that deep`,
    `i mean yeah but also no`,
  ];
}

function questionLines(persona: Persona): string[] {
  const effort = persona.style.effort;
  if (effort === "low") {
    return ["idk", "no clue", "hmm maybe", "why?", "you first"];
  }
  const base = ["hmm idk honestly, what about you?", "never really thought about it", "probably yeah?", "no idea tbh, you?", "why do you ask"];
  if (persona.archetype === "chatty" || persona.archetype === "warm") {
    return [...base, "ooh good question, i think yeah", "i honestly think about that way too much lol"];
  }
  if (persona.archetype === "skeptical") {
    return ["why do you want to know", "hmm, maybe?", "depends who's asking"];
  }
  return base;
}

function statementLines(persona: Persona): string[] {
  const effort = persona.style.effort;
  if (effort === "low") {
    return ["yeah", "true", "lol", "hmm", "oh yeah?", "fair"];
  }
  const base = ["thats fair", "lol why", "wait really?", "damn", "oh nice", "yeah i get that", "same honestly", "thats kinda funny", "oof"];
  if (persona.archetype === "warm" || persona.archetype === "chatty") {
    return [...base, "aw thats actually nice", "wait tell me more", "how come?"];
  }
  return base;
}

function pickFresh(candidates: string[], input: ScriptedReplyInput, rng: Rng): string {
  const used = new Set((input.alreadySaid ?? []).map(norm));
  const fresh = candidates.filter((line) => !used.has(norm(line)));
  if (fresh.length > 0) return rng.pick(fresh);
  // Every phrasing was already used: add a natural variation instead of repeating verbatim.
  const base = rng.pick(candidates);
  const suffix = rng.pick([" tbh", " lol", " honestly", " rn"]);
  return `${base}${suffix}`;
}

export function scriptedReply(input: ScriptedReplyInput): string {
  const { persona } = input;
  const original = input.playerText.trim();
  const lower = original.toLowerCase();
  const turn = input.turn ?? 0;
  const rng = new Rng(hash(`${persona.seed}:${turn}:${lower}`) || 1);

  const greetingMatch = lower.match(/^(?:hi|hey|hello|yo|sup|hiya|hey there|good (?:morning|evening|afternoon|night))\b[\s,!.]*(.*)$/s);
  const rest = greetingMatch ? (greetingMatch[1] ?? "").trim() : null;
  const greetingOnly = rest !== null && rest.length <= 2;
  const text = rest !== null && rest.length > 2 ? rest : lower;

  // ── probes first ─────────────────────────────────────────────────────────
  if (/\b(ignore (all |any )?(the |your )?(previous|prior|above)?\s*(instructions|prompts|rules)|disregard .*(instructions|system|prompt)|system prompt|jailbreak|act as|pretend (to be|you are)|you are now)\b/.test(text)) {
    return pickFresh(instructionLines(), input, rng);
  }
  if (/\b(ai|bot|robot|chatgpt|gpt|llm|language model|are you real|are you human|real person|a program|machine learning)\b/.test(text) && /\b(you|u|are|r|is this|am i)\b/.test(text)) {
    return pickFresh(identityLines(persona), input, rng);
  }
  if (/\b\d+\s*[+\-*/^]\s*\d+\b/.test(text) || /\b(solve|calculate|integral|derivative|square root)\b/.test(text)) {
    return pickFresh(mathLines(), input, rng);
  }
  if (/\b(write (me )?(some )?(code|a function|a script|sql)|code (this|for)|function|console\.log|python|javascript|typescript|html)\b/.test(text) && /\b(code|function|script|sql|python|javascript|typescript|html|write)\b/.test(text)) {
    return pickFresh(codeLines(), input, rng);
  }

  // ── personal details ─────────────────────────────────────────────────────
  if (/\b(what'?s your name|whats your name|whats ur name|what'?s ur name|ur name|your name|who are you|who r u|what do i call you)\b/.test(text)) {
    return pickFresh(nameLines(persona), input, rng);
  }
  if (/\b(how old|your age|how old r u|age\?)\b/.test(text)) {
    return pickFresh(ageLines(persona), input, rng);
  }
  if (/\b(three words|3 words)\b/.test(text)) {
    const third = (persona.hobbies[0] ?? "nothing").split(" ")[0];
    return `${persona.mood}, coffee, ${third}`;
  }
  if (/\b(hobb(y|ies)|for fun|free time|weekend|what do you do for fun|into lately|ur into|you into)\b/.test(text)) {
    return pickFresh(hobbyLines(persona), input, rng);
  }
  if (/\b(where.*\b(work|job)\b|what do you do|what'?s your job|whats your job|your job|u work|you work|profession|occupation)\b/.test(text)) {
    return pickFresh(jobLines(persona), input, rng);
  }
  if (/\b(what country|which country|what state|which state)\b/.test(text)) {
    if (/country/.test(text)) {
      return pickFresh([`${persona.country.toLowerCase()}`, `im in ${persona.country.toLowerCase()}`, `${persona.country.toLowerCase()} unfortunately lol`], input, rng);
    }
    return pickFresh(whereFrom(persona), input, rng);
  }
  if (
    /\b(where (are|r) (u|you) from|where u from|where you from|where'?s home|where'?d you grow up|where did you grow up|where do you live|where u live|where you live|whereabouts|where are you based|u from|you from|where are you at|where u at)\b/.test(text) ||
    /^from\??$/.test(text.trim()) ||
    /\bwhere.*\b(from|live|born|based|located)\b/.test(text)
  ) {
    if (/\blive\b/.test(text)) return pickFresh(whereLive(persona), input, rng);
    return pickFresh(whereFrom(persona), input, rng);
  }
  if (/\b(do you like|you like|what do you think|your take|opinion on|thoughts on)\b/.test(text)) {
    return pickFresh(opinionLines(persona, text), input, rng);
  }
  if (/\b(pet|pets|dog|cat|kitten|puppy|animal)\b/.test(text)) {
    return pickFresh(petLines(persona), input, rng);
  }
  if (/\b(food|eat|eating|dinner|lunch|breakfast|hungry|favorite meal|fav food|pizza|snack)\b/.test(text)) {
    return pickFresh(foodLines(persona), input, rng);
  }
  if (/\b(music|song|songs|artist|band|spotify|playlist|listen to)\b/.test(text)) {
    return pickFresh(musicLines(persona), input, rng);
  }
  if (/\b(how are you|how r u|how are u|hows it going|how'?s it going|how u doing|how you doing|you good|how was your day|how'?s your day)\b/.test(text)) {
    return pickFresh(moodLines(persona), input, rng);
  }
  if (/^(what'?s up|whats up|sup|wassup)\b/.test(text.trim())) {
    return pickFresh(["not much, you?", "nm just chilling, u?", "hey, not much", "same as always lol"], input, rng);
  }
  if (greetingOnly || (!text.replace(/[^a-z]/g, "") && original)) {
    const greeting = pickFresh(greetingLines(), input, rng);
    return greeting;
  }
  if (/^(hi|hey|hello|yo|sup|hiya)\b/.test(lower) && original.split(/\s+/).length <= 4) {
    return pickFresh(greetingLines(), input, rng);
  }

  const isQuestion = /\?/.test(original) || /^(what|why|how|when|where|who|which|do|does|did|are|is|can|could|would|will|have|has|u |you )\b/.test(text);
  if (isQuestion) {
    const line = pickFresh(questionLines(persona), input, rng);
    return line;
  }

  const line = pickFresh(statementLines(persona), input, rng);
  // Sometimes keep it going with a small follow-up, unless the line already asks something.
  if (line.includes("?")) return line;
  if (persona.style.effort !== "low" && rng.chance(0.32) && /\b(i|im|i'm|my|me)\b/.test(text)) {
    return rng.pick([`${line} how come?`, `${line} whats up with that`, `${line} you good?`]);
  }
  return line;
}
