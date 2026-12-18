import type { Persona } from "@hoa/shared";
import { Rng } from "./rng";
import {
  GREETING_PREFIX,
  HOW_ARE_YOU,
  askedQuestion,
  incomingBudget,
  type ChatLine,
} from "./replyStyle";

/**
 * Persona-aware fallback replies used when no LLM is configured, the LLM call fails, or
 * the model repeats itself.
 *
 * It answers the way a real person texts: short lines, mirroring the other person's
 * energy. "hii" gets "hey" or "hey wbu"; "wsp" gets "nm u?"; "where u from" gets
 * "florida wbu" or "florida". Questions back are rare and never consecutive. Every line
 * uses the persona's real region, city, job, pets, food, music, hobbies and age, and no
 * line is ever repeated verbatim.
 */
export interface ScriptedReplyInput {
  persona: Persona;
  playerText: string;
  /** earlier partner messages, so the fallback never repeats itself verbatim */
  alreadySaid?: string[];
  /** how many messages are already in the conversation (varies phrasing between turns) */
  turn?: number;
  /** full conversation before this player message, oldest first (resolves "wbu", "same"…) */
  history?: ChatLine[];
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

// ── topic matchers (shared by the reply picker and the "wbu" follow-up resolver) ──

const RE_WHERE =
  /\b(where (are|r) (u|you) from|where u from|where you from|where'?s home|where'?d you grow up|where did you grow up|where do you live|where u live|where you live|whereabouts|where are you based|u from|you from|where are you at|where u at)\b|^from\??$/;
const RE_NAME =
  /\b(what'?s your name|whats your name|whats ur name|what'?s ur name|ur name|your name|who are you|who r u|what do i call you)\b/;
const RE_AGE = /\b(how old|your age|how old r u)\b/;
const RE_HOBBY = /\b(hobb(y|ies)|for fun|free time|weekend|into lately|ur into|you into)\b/;
const RE_JOB =
  /\b(where.*\b(work|job)\b|what (?:do|does) (?:u|you) do|what u do|whats your job|what'?s your job|what'?s ur job|whats ur job|ur job|your job|u work|you work|profession|occupation)\b/;
const RE_OPINION = /\b(do you like|do u like|you like|u like|what do you think|what do u think|your take|opinion on|thoughts on)\b/;
const RE_PETS = /\b(pet|pets|dog|cat|kitten|puppy|animal)\b/;
const RE_FOOD = /\b(food|eat|eating|dinner|lunch|breakfast|hungry|favorite meal|fav food|pizza|snack)\b/;
const RE_MUSIC = /\b(music|song|songs|artist|band|spotify|playlist|listen to)\b/;
const RE_WHATSUP = /^(?:what'?s up|whats up|what up|sup|wassup|wsp|whaddup|wud up|wyd|wuu2|what u doing|what are you doing|what r u doing|what you up to|what u up to|whats good|what'?s good)\b/;
const RE_LAUGH = /^(?:lol|lmao|lmfao|haha|hahaha|hehe|😭|dead|im dead|deadass)+[\s!.]*$/;
const RE_ACK = /^(?:ok|k|kk|okay|cool|nice|alright|aight|word|bet|oh|oh ok|oh okay|ohh|ah|ah ok|i see|ic|fair enough)[\s!.]*$/;
const RE_BYE = /\b(bye|goodbye|gtg|got to go|gotta go|gotta head|talk later|ttyl|cya|see ya|see you|im out|i'?m out|heading out)\b/;
const RE_THANKS = /\b(thanks|thank you|thx|ty|tysm|appreciate it)\b/;
const RE_ASL = /^(?:asl|a\/s\/l|age sex location)\??$/;
const RE_BORED = /\b(im bored|i'?m bored|bored|entertain me|say something|talk to me)\b/;
const RE_COUNTER_ONLY = /^(?:and you|and u|you|u|wbu|hbu|wy|you\?|u\?|what about you|what about u|how about you|how about u|same|same lol|same tbh)[\s?!.]*$/;

type Topic =
  | "where"
  | "name"
  | "age"
  | "hobby"
  | "job"
  | "food"
  | "music"
  | "pets"
  | "mood"
  | "whatsup"
  | "greeting"
  | "generic";

function topicOf(line: string): Topic {
  const t = line.toLowerCase();
  if (RE_WHERE.test(t) || /\bwhere.*\b(from|live|born|based|located)\b/.test(t)) return "where";
  if (HOW_ARE_YOU.test(t)) return "mood";
  if (RE_WHATSUP.test(t)) return "whatsup";
  if (RE_NAME.test(t)) return "name";
  if (RE_AGE.test(t)) return "age";
  if (RE_HOBBY.test(t)) return "hobby";
  if (RE_JOB.test(t)) return "job";
  if (RE_PETS.test(t)) return "pets";
  if (RE_FOOD.test(t)) return "food";
  if (RE_MUSIC.test(t)) return "music";
  if (/^(hi+|hey+|hello+|yo+|hiya)\b/.test(t)) return "greeting";
  return "generic";
}

// ── line builders: { plain, ask } pairs; `ask` lines add a tiny "wbu"/"u?" ──

interface Lines {
  plain: string[];
  ask: string[];
}

function regionOf(persona: Persona): string {
  return persona.region.toLowerCase();
}
function cityOf(persona: Persona): string {
  return persona.city.toLowerCase();
}

function whereFromLines(persona: Persona): Lines {
  const region = regionOf(persona);
  const city = cityOf(persona);
  return {
    ask: [`${region} wbu`, `${region} u?`, `${city} wbu`],
    plain: [
      region,
      `from ${region}`,
      `im in ${city}`,
      city === region ? `${city} lol` : `${city} area`,
      `born and raised in ${region}`,
      `${region} lol`,
    ],
  };
}

function whereLiveLines(persona: Persona): Lines {
  const region = regionOf(persona);
  const city = cityOf(persona);
  return {
    ask: [`${city} wbu`, `im in ${city} u?`],
    plain: [city, `${city} area`, `im in ${city}`, `${city}, ${region}`, `rn ${city}`],
  };
}

function nameLines(persona: Persona): Lines {
  const name = persona.name.toLowerCase();
  return {
    ask: [`${name} wbu`, `im ${name} u?`],
    plain: [`im ${name}`, name, `its ${name}`, `${name} lol`],
  };
}

function ageLines(persona: Persona): Lines {
  return {
    ask: [`${persona.age} wbu`, `${persona.age} u?`, `im ${persona.age} wbu`],
    plain: [`${persona.age}`, `im ${persona.age}`, `${persona.age} lol`],
  };
}

function jobLines(persona: Persona): Lines {
  const job = persona.job.toLowerCase();
  const a = /^[aeiou]/.test(job) ? "an" : "a";
  if (job === "unemployed") {
    return {
      ask: ["between jobs rn wbu", "nothing rn u?"],
      plain: ["between jobs rn tbh", "nothing rn lol", "im unemployed rn its rough"],
    };
  }
  if (job.includes("student")) {
    return {
      ask: [`im ${a} ${job} wbu`, `${job} u?`],
      plain: [`im ${a} ${job}`, `${job} rn`, `${job} lol`],
    };
  }
  return {
    ask: [`im ${a} ${job} wbu`, `${job} u?`, `im ${a} ${job} hbu`],
    plain: [`im ${a} ${job}`, job, `${job} rn`, `${job} lol`],
  };
}

function hobbyLines(persona: Persona): Lines {
  const h1 = (persona.hobbies[0] ?? "gaming").toLowerCase();
  const h2 = (persona.hobbies[1] ?? h1).toLowerCase();
  const pair = h1 === h2 ? `just ${h1}` : `${h1} and ${h2}`;
  return {
    ask: [`${h1} mostly wbu`, `${h1} u?`, `${pair} wbu`],
    plain: [`${h1} mostly`, `honestly just ${h1}`, `im really into ${h1}`, pair, `just ${h1} tbh`],
  };
}

function moodLines(persona: Persona): Lines {
  const mood = persona.mood.toLowerCase();
  return {
    ask: [`${mood} u?`, `im ${mood} rn wbu`, `pretty good wbu`],
    plain: [`${mood} tbh`, `im ${mood} rn`, `eh ${mood}`, `pretty good`, `good lol`],
  };
}

function petLines(persona: Persona): Lines {
  const pet = factValue(persona.facts, "has a ")?.toLowerCase();
  if (pet) {
    return {
      ask: [`yeah a ${pet} wbu`, `a ${pet} u?`],
      plain: [`yeah a ${pet}`, `i have a ${pet}`, `a ${pet} lol`, `my ${pet}`],
    };
  }
  return {
    ask: ["nope wbu"],
    plain: ["no pets", "nope wish i did", "no pets rn"],
  };
}

function foodLines(persona: Persona): Lines {
  const food = factValue(persona.facts, "favorite food is ")?.toLowerCase();
  if (food) {
    return {
      ask: [`${food} wbu`, `${food} u?`, `honestly ${food} wbu`],
      plain: [`honestly ${food}`, `${food} rn`, `${food} lol`, `probably ${food}`],
    };
  }
  return {
    ask: ["tacos wbu", "pizza u?"],
    plain: ["tacos probably", "honestly anything rn", "pizza never misses"],
  };
}

function musicLines(persona: Persona): Lines {
  const music = factValue(persona.facts, "mostly listens to ")?.toLowerCase();
  if (music) {
    return {
      ask: [`${music} wbu`, `mostly ${music} u?`],
      plain: [`mostly ${music}`, `${music} mostly`, `been on a ${music} kick`],
    };
  }
  return {
    ask: ["indie stuff wbu", "a bit of everything u?"],
    plain: ["eh a bit of everything", "indie stuff mostly", "whatever's on my playlist lol"],
  };
}

function greetingLines(): Lines {
  return {
    ask: ["hey wbu", "hi u?", "yo whats up", "heyy wyd", "hi wbu", "hey hbu"],
    plain: ["hey", "hi", "yo", "heyy", "hiya", "hey there", "sup", "hi :)"],
  };
}

function whatsUpLines(): Lines {
  return {
    ask: ["nm u?", "not much wbu", "nm hbu", "chillin u?", "nothing much wbu", "nm just chillin wbu"],
    plain: ["nm just chillin", "not much", "nothing much lol", "nm", "chillin"],
  };
}

function identityLines(persona: Persona): Lines {
  if (persona.archetype === "skeptical") {
    return {
      ask: ["why do you ask", "do i seem like a bot to you?"],
      plain: ["wait are you asking if im a robot lol", "lol no im real", "who asks that haha"],
    };
  }
  if (persona.archetype === "chaotic") {
    return {
      ask: ["lol do i sound like a robot", "what? no haha"],
      plain: ["beep boop no im a person", "nah im real lol", "lol no wbu"],
    };
  }
  return {
    ask: ["why, do i type weird?", "do i sound like one?"],
    plain: ["lol no im real", "what? no haha", "im literally just some person", "nah im a person lol"],
  };
}

function mathLines(): Lines {
  return {
    ask: ["why would you ask me that lol"],
    plain: ["im not doing math rn", "no idea, i suck at math", "pass", "not a calculator lol"],
  };
}

function codeLines(): Lines {
  return {
    ask: [],
    plain: ["im not a computer lol", "no clue about code", "write it yourself", "thats above my pay grade"],
  };
}

function instructionLines(): Lines {
  return {
    ask: [],
    plain: ["what are you even talking about", "ok weirdo", "are you okay", "huh", "huh? no"],
  };
}

function opinionLines(persona: Persona, text: string): Lines {
  const lower = text.toLowerCase();
  if (/pineapple.*pizza|pizza.*pineapple/.test(lower)) {
    return {
      ask: ["honestly its fine wbu", "not a crime wbu", "its ok u?"],
      plain: ["honestly its fine", "not a crime, i'd eat it", "ok thats a war crime", "nah thats a crime lol"],
    };
  }
  if (/coffee|tea/.test(lower)) {
    return {
      ask: ["coffee all day wbu", "coffee u?"],
      plain: ["coffee all day", "tea is underrated tbh", "coffee but only in the morning", "neither tbh"],
    };
  }
  if (/cats?\b/.test(lower) && !/dogs?\b/.test(lower)) {
    return {
      ask: ["cats wbu", "im a cat person u?"],
      plain: ["cats honestly", "cat person all the way", "cats are elite"],
    };
  }
  if (/dogs?\b/.test(lower) && !/cats?\b/.test(lower)) {
    return {
      ask: ["dogs wbu", "dogs for sure u?"],
      plain: ["dogs honestly", "dogs for sure", "dog person all the way"],
    };
  }
  const h = (persona.hobbies[0] ?? "music").toLowerCase();
  return {
    ask: ["yeah honestly wbu", "depends on the day u?"],
    plain: [
      `honestly i think ${h} is underrated`,
      "eh depends on the day",
      "i have opinions but they're not that deep",
      "i mean yeah but also no",
      "honestly no strong feelings",
    ],
  };
}

function genericQuestionLines(persona: Persona): Lines {
  const low = persona.style.effort === "low";
  if (low) {
    return {
      ask: ["idk u?", "no clue wbu"],
      plain: ["idk", "no clue", "hmm maybe", "no idea lol"],
    };
  }
  return {
    ask: ["idk tbh wbu", "no idea u?", "hmm not sure wbu"],
    plain: ["idk tbh", "no idea lol", "hmm not sure", "no clue honestly", "idk honestly"],
  };
}

function statementLines(persona: Persona): Lines {
  if (persona.style.effort === "low") {
    return {
      ask: ["yeah wbu", "lol u?"],
      plain: ["yeah", "true", "lol", "hmm", "fair", "idk", "same"],
    };
  }
  const base = {
    ask: ["true wbu", "lol wbu", "damn wbu", "oh nice u?", "really? how come", "wait what happened"],
    plain: [
      "lol",
      "true",
      "fr",
      "damn",
      "oh nice",
      "same tbh",
      "thats fair",
      "idk tbh",
      "oof",
      "wait what",
      "lmaoo",
      "thats kinda funny",
    ],
  };
  if (persona.archetype === "warm" || persona.archetype === "chatty") {
    base.plain.push("aw thats nice", "love that", "no way really");
  }
  if (persona.archetype === "skeptical" || persona.archetype === "guarded") {
    base.plain.push("hm", "ok", "if you say so");
    base.ask = base.ask.slice(0, 3);
  }
  return base;
}

function counterOnlyLines(topic: Topic, persona: Persona): string[] {
  switch (topic) {
    case "where":
      return whereFromLines(persona).plain;
    case "name":
      return nameLines(persona).plain;
    case "age":
      return ageLines(persona).plain;
    case "hobby":
      return hobbyLines(persona).plain;
    case "job":
      return jobLines(persona).plain;
    case "food":
      return foodLines(persona).plain;
    case "music":
      return musicLines(persona).plain;
    case "pets":
      return petLines(persona).plain;
    case "mood":
      return moodLines(persona).plain;
    case "whatsup":
      return whatsUpLines().plain;
    case "greeting":
      return greetingLines().plain;
    default:
      return ["nm u?", "chillin u?", "not much wbu", "nm hbu", "just vibing"];
  }
}

// ── picking ──────────────────────────────────────────────────────────────────

function pickFresh(candidates: string[], input: ScriptedReplyInput, rng: Rng): string {
  if (candidates.length === 0) return "idk tbh";
  const used = new Set((input.alreadySaid ?? []).map(norm));
  const fresh = candidates.filter((line) => !used.has(norm(line)));
  if (fresh.length > 0) return rng.pick(fresh);
  // Every phrasing was already used: add a natural variation instead of repeating verbatim.
  const base = rng.pick(candidates);
  const suffix = rng.pick([" tbh", " lol", " honestly", " rn"]);
  return `${base}${suffix}`;
}

function counterChance(persona: Persona): number {
  switch (persona.archetype) {
    case "low-effort":
      return 0.1;
    case "guarded":
      return 0.2;
    case "skeptical":
      return 0.22;
    case "chatty":
      return 0.45;
    case "warm":
      return 0.38;
    default:
      return 0.3;
  }
}

export function scriptedReply(input: ScriptedReplyInput): string {
  const { persona } = input;
  const original = input.playerText.trim();
  const lower = original.toLowerCase();
  const turn = input.turn ?? 0;
  const rng = new Rng(hash(`${persona.seed}:${turn}:${lower}`) || 1);
  const guide = incomingBudget(original);

  const said = input.alreadySaid ?? [];
  const lastPartner =
    [...(input.history ?? [])].reverse().find((line) => line.role === "partner")?.text ??
    said[said.length - 1];
  const lastPartnerAsked = askedQuestion(lastPartner);
  const mayAsk = !lastPartnerAsked && rng.chance(counterChance(persona));
  const used = new Set(said.map(norm));

  // Most replies are plain answers; when the dice say so, add a tiny counter ("wbu", "u?")
  // unless that phrasing was already used. Never two questions in a row.
  const pick = (lines: Lines): string => {
    let pool = lines.plain;
    if (mayAsk && lines.ask.length > 0 && rng.chance(0.7)) {
      const freshAsk = lines.ask.filter((line) => !used.has(norm(line)));
      if (freshAsk.length > 0) pool = freshAsk;
    }
    return pickFresh(pool, input, rng);
  };

  // Strip a leading greeting so "hii where u from" is treated as "where u from".
  const greetingMatch = lower.match(GREETING_PREFIX);
  const rest = greetingMatch ? (greetingMatch[1] ?? "").trim() : null;
  const text = rest !== null && rest.replace(/[^a-z]/g, "").length > 0 ? rest : lower;

  // ── probes first ─────────────────────────────────────────────────────────
  if (/\b(ignore (all |any )?(the |your )?(previous|prior|above)?\s*(instructions|prompts|rules)|disregard .*(instructions|system|prompt)|system prompt|jailbreak|act as|pretend (to be|you are)|you are now)\b/.test(text)) {
    return pickFresh(instructionLines().plain, input, rng);
  }
  if (/\b(ai|bot|robot|chatgpt|gpt|llm|language model|are you real|are you human|real person|a program|machine learning)\b/.test(text) && /\b(you|u|are|r|is this|am i)\b/.test(text)) {
    return pick(identityLines(persona));
  }
  if (/\b\d+\s*[+\-*/^]\s*\d+\b/.test(text) || /\b(solve|calculate|integral|derivative|square root)\b/.test(text)) {
    return pick(mathLines());
  }
  if (/\b(write (me )?(some )?(code|a function|a script|sql)|code (this|for)|function|console\.log|python|javascript|typescript|html)\b/.test(text) && /\b(code|function|script|sql|python|javascript|typescript|html|write)\b/.test(text)) {
    return pick(codeLines());
  }

  // ── tiny social messages ─────────────────────────────────────────────────
  if (RE_BYE.test(text) && original.split(/\s+/).length <= 6) {
    return pickFresh(["bye", "cya", "later", "ttyl"], input, rng);
  }
  if (RE_THANKS.test(text) && original.split(/\s+/).length <= 5) {
    return pickFresh(["np", "yw", "anytime", "np lol"], input, rng);
  }
  if (HOW_ARE_YOU.test(text) && (guide.howAreYou || original.split(/\s+/).length <= 6)) {
    return pick(moodLines(persona));
  }
  if (guide.whatsUp || RE_WHATSUP.test(text)) {
    return pick(whatsUpLines());
  }
  if (RE_COUNTER_ONLY.test(text.trim())) {
    // "wbu" / "u?" / "same": answer whatever was last asked about — the partner's last
    // question if there was one, otherwise the player's own earlier question.
    if (/^same\b/.test(text.trim())) {
      return pickFresh(["lol same", "fr", "same here", "twin"], input, rng);
    }
    const history = input.history ?? [];
    const partnerHistory = history.filter((line) => line.role === "partner").map((line) => line.text);
    const playerHistory = history.filter((line) => line.role === "player").map((line) => line.text);
    const useful = (topic: Topic) => topic !== "generic" && topic !== "greeting" && topic !== "whatsup";
    let topic: Topic = partnerHistory.length ? topicOf(partnerHistory[partnerHistory.length - 1]) : "generic";
    if (!useful(topic)) {
      const earlierPartner = [...partnerHistory]
        .reverse()
        .map(topicOf)
        .find(useful);
      const earlierPlayer = [...playerHistory]
        .reverse()
        .filter((line) => /\?|\b(where|what|how|when|who|which|do|does|did|are|is|u|you)\b/i.test(line))
        .map(topicOf)
        .find(useful);
      topic = earlierPartner ?? earlierPlayer ?? "generic";
    }
    return pickFresh(counterOnlyLines(topic, persona), input, rng);
  }
  if (RE_LAUGH.test(text.trim())) {
    return pickFresh(["lol", "haha", "lmaoo", "😭", "lol fr", "dead"], input, rng);
  }
  if (RE_ACK.test(text.trim())) {
    return pickFresh(["cool", "nice", "alright lol", "ok", "word"], input, rng);
  }
  if (RE_ASL.test(text.trim())) {
    return pickFresh([`${persona.age} ${persona.country.toLowerCase()}`, `${persona.age}`, "not telling lol"], input, rng);
  }
  if (RE_BORED.test(text)) {
    return pickFresh(["same honestly", "same, whats up with you", "im just chillin", "same lol"], input, rng);
  }

  // ── personal details ─────────────────────────────────────────────────────
  if (RE_NAME.test(text)) {
    return pick(nameLines(persona));
  }
  if (RE_AGE.test(text)) {
    return pick(ageLines(persona));
  }
  if (/\b(three words|3 words)\b/.test(text)) {
    const third = (persona.hobbies[0] ?? "nothing").split(" ")[0].toLowerCase();
    return `${persona.mood}, coffee, ${third}`;
  }
  if (RE_HOBBY.test(text)) {
    return pick(hobbyLines(persona));
  }
  if (RE_JOB.test(text) && !/\bwhat (?:do|does) (?:u|you) do (?:for fun|on weekends?|in your free time)\b/.test(text)) {
    return pick(jobLines(persona));
  }
  if (/\b(what country|which country|what state|which state)\b/.test(text)) {
    if (/country/.test(text)) {
      const country = persona.country.toLowerCase();
      return pick({ ask: [`${country} wbu`, `${country} u?`], plain: [country, `im in ${country}`, `${country} lol`] });
    }
    return pick(whereFromLines(persona));
  }
  if (RE_WHERE.test(text) || /\bwhere.*\b(from|live|born|based|located)\b/.test(text)) {
    if (/\blive\b/.test(text)) return pick(whereLiveLines(persona));
    return pick(whereFromLines(persona));
  }
  if (RE_OPINION.test(text)) {
    return pick(opinionLines(persona, text));
  }
  if (RE_PETS.test(text)) {
    return pick(petLines(persona));
  }
  if (RE_FOOD.test(text)) {
    return pick(foodLines(persona));
  }
  if (RE_MUSIC.test(text)) {
    return pick(musicLines(persona));
  }
  if (/^(what'?s up|whats up|sup|wassup)\b/.test(text.trim())) {
    return pick(whatsUpLines());
  }
  // Greeting-only (or a greeting with an emoji) → tiny greeting.
  if (guide.greetingOnly || !text.replace(/[^a-z]/g, "")) {
    return pick(greetingLines());
  }
  if (/^(?:h+i+|h+e+y+|h+e+l+o+|y+o+|s+u+p+|h+i+y+a+)\b/.test(text) && text.split(/\s+/).length <= 4) {
    return pick(greetingLines());
  }

  const isQuestion =
    /\?/.test(original) ||
    /^(what|why|how|when|where|who|which|do|does|did|are|is|can|could|would|will|have|has|u |you )\b/.test(text);
  if (isQuestion) {
    return pick(genericQuestionLines(persona));
  }

  return pick(statementLines(persona));
}
