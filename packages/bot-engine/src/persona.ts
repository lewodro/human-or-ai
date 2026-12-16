import type { Difficulty, Persona, PersonaArchetype, TextingStyle } from "@hoa/shared";
import { Rng } from "./rng";

interface Country {
  name: string;
  code: string;
  slang: string[];
}

const COUNTRIES: Country[] = [
  { name: "United States", code: "US", slang: ["tbh", "ngl", "lowkey", "fr", "bruh"] },
  { name: "United Kingdom", code: "GB", slang: ["innit", "mate", "tbh", "proper", "reckon"] },
  { name: "Canada", code: "CA", slang: ["tbh", "eh", "lowkey", "bud"] },
  { name: "Australia", code: "AU", slang: ["mate", "yeah nah", "heaps", "arvo"] },
  { name: "Germany", code: "DE", slang: ["tbh", "okay", "krass", "halt"] },
  { name: "Netherlands", code: "NL", slang: ["tbh", "gezellig", "lekker", "hmm"] },
  { name: "India", code: "IN", slang: ["yaar", "tbh", "na", "bare"] },
  { name: "Brazil", code: "BR", slang: ["mano", "tipo", "kkk", "sério"] },
  { name: "Nigeria", code: "NG", slang: ["sha", "abi", "omo", "tbh"] },
  { name: "Philippines", code: "PH", slang: ["haha", "lol", "char", "opo"] },
  { name: "Sweden", code: "SE", slang: ["tbh", "asså", "typ", "hmm"] },
  { name: "Japan", code: "JP", slang: ["hmm", "tbh", "sou da", "lol"] },
];

const FIRST_NAMES = [
  "Maya", "Jonas", "Priya", "Deniz", "Sam", "Nia", "Marco", "Lena", "Omar", "Tess",
  "Kai", "Ruth", "Diego", "Anya", "Bilal", "Jo", "Mina", "Theo", "Zara", "Luca",
];

const JOBS = [
  "barista", "night-shift nurse", "CS student", "warehouse picker", "junior dev",
  "primary school teacher", "rideshare driver", "line cook", "graphic designer",
  "accountant", "retail shift lead", "unemployed", "grad student", "electrician",
  "dog walker", "customer support rep", "bakery assistant", "data analyst",
  "sound engineer", "postal worker",
];

const HOBBIES = [
  "football", "gaming", "cooking", "the gym", "anime", "thrifting", "guitar",
  "hiking", "doomscrolling", "photography", "board games", "running", "baking",
  "basketball", "pottery", "chess", "cycling", "karaoke", "reading thrillers",
  "fixing old bikes",
];

const MOODS = [
  "tired", "bored", "curious", "distracted", "grumpy", "hyped", "chill",
  "stressed", "playful", "skeptical", "sleepy", "restless",
];

const PETS = ["cat", "dog", "rabbit", "parrot", "hamster"];
const PET_NAMES = ["Miso", "Biscuit", "Nala", "Tofu", "Pepper", "Ozzy", "Luna", "Bean"];
const SKILLS = ["cooking", "Spanish", "bass guitar", "skateboarding", "coding", "pottery", "driving stick"];
const CITIES = ["Leeds", "Austin", "Hamilton", "Mannheim", "Porto", "Bristol", "Lagos", "Cebu", "Bergen", "Kyoto", "Delhi", "Recife"];
const EVENTS = [
  "moved to a new flat last month",
  "just got dumped",
  "started a new job on Monday",
  "is broke until payday",
  "hasn't slept properly all week",
  "is training for a half marathon",
  "lost their wallet yesterday",
  "is trying to quit vaping",
];

const ARCHETYPE_WEIGHTS: [PersonaArchetype, number][] = [
  ["low-effort", 24],
  ["chatty", 17],
  ["warm", 15],
  ["skeptical", 12],
  ["nerdy", 12],
  ["chaotic", 10],
  ["guarded", 10],
];

interface ArchetypeConfig {
  avgWords: [number, number];
  asks: [number, number];
  effort: TextingStyle["effort"];
  lowercase: number;
  emoji: [number, number];
  typo: [number, number];
  wpm: [number, number];
  slangChance: number;
}

const ARCHETYPES: Record<PersonaArchetype, ArchetypeConfig> = {
  "low-effort": { avgWords: [3, 8], asks: [0.05, 0.3], effort: "low", lowercase: 0.82, emoji: [0, 0.08], typo: [0.02, 0.06], wpm: [22, 42], slangChance: 0.6 },
  chatty: { avgWords: [12, 24], asks: [0.5, 0.85], effort: "high", lowercase: 0.35, emoji: [0.1, 0.3], typo: [0.01, 0.04], wpm: [45, 78], slangChance: 0.35 },
  warm: { avgWords: [8, 16], asks: [0.4, 0.7], effort: "medium", lowercase: 0.45, emoji: [0.15, 0.35], typo: [0.01, 0.03], wpm: [35, 60], slangChance: 0.25 },
  skeptical: { avgWords: [5, 13], asks: [0.5, 0.8], effort: "medium", lowercase: 0.55, emoji: [0, 0.12], typo: [0.01, 0.03], wpm: [38, 62], slangChance: 0.2 },
  nerdy: { avgWords: [10, 20], asks: [0.4, 0.75], effort: "high", lowercase: 0.4, emoji: [0.05, 0.2], typo: [0.01, 0.03], wpm: [50, 85], slangChance: 0.25 },
  chaotic: { avgWords: [5, 18], asks: [0.3, 0.65], effort: "medium", lowercase: 0.7, emoji: [0.2, 0.5], typo: [0.04, 0.1], wpm: [42, 92], slangChance: 0.55 },
  guarded: { avgWords: [4, 10], asks: [0.15, 0.45], effort: "low", lowercase: 0.6, emoji: [0, 0.1], typo: [0.01, 0.03], wpm: [26, 48], slangChance: 0.15 },
};

function buildFacts(rng: Rng, age: number): string[] {
  const count = rng.int(3, 5);
  const pool: string[] = [
    `has a ${rng.pick(PETS)} named ${rng.pick(PET_NAMES)}`,
    `works ${rng.pick(["early", "night", "weekend", "double"])} shifts`,
    `is learning ${rng.pick(SKILLS)}`,
    `lives with ${rng.pick(["a roommate", "their parents", "two friends", "their sister", "nobody"])}`,
    `grew up in ${rng.pick(CITIES)}`,
    rng.pick(EVENTS),
    `is ${age} and still ${rng.pick(["gets carded", "sleeps with a stuffed animal", "can't drive", "hates phone calls"])}`,
    `has ${rng.int(1, 3)} sibling${rng.chance(0.4) ? "s" : ""}`,
    `plays ${rng.pick(HOBBIES)} most weekends`,
    `is ${rng.pick(["bad", "decent", "obsessed"])} at ${rng.pick(HOBBIES)}`,
  ];
  return rng.shuffle(pool).slice(0, count);
}

function difficultyStyle(style: TextingStyle, difficulty: Difficulty): TextingStyle {
  if (difficulty === "easy") {
    return {
      ...style,
      typoRate: style.typoRate * 0.1,
      emojiRate: style.emojiRate * 0.4,
      lowercase: false,
      punctuation: "normal",
      asksQuestions: Math.min(0.9, style.asksQuestions + 0.2),
      avgWords: Math.round(style.avgWords * 1.35),
    };
  }
  if (difficulty === "medium") {
    return { ...style, typoRate: style.typoRate * 0.55, emojiRate: style.emojiRate * 0.8 };
  }
  return style;
}

export function createPersona(input: { seed: number; difficulty: Difficulty }): Persona {
  const rng = new Rng(input.seed);
  const archetype = rng.weighted(ARCHETYPE_WEIGHTS);
  const cfg = ARCHETYPES[archetype];
  const country = rng.pick(COUNTRIES);
  const age = rng.int(18, 46);
  const mood = rng.pick(MOODS);

  const slangPool = rng.shuffle(country.slang);
  const slang = slangPool.slice(0, rng.int(2, 3));

  const style = difficultyStyle(
    {
      lowercase: rng.chance(cfg.lowercase),
      punctuation: rng.weighted([
        ["minimal", archetype === "low-effort" || archetype === "guarded" ? 5 : 2],
        ["normal", 5],
        ["expressive", archetype === "chaotic" || archetype === "chatty" ? 4 : 1],
      ]),
      slang,
      emojiRate: rng.float() * (cfg.emoji[1] - cfg.emoji[0]) + cfg.emoji[0],
      typoRate: rng.float() * (cfg.typo[1] - cfg.typo[0]) + cfg.typo[0],
      avgWords: rng.int(cfg.avgWords[0], cfg.avgWords[1]),
      asksQuestions: rng.float() * (cfg.asks[1] - cfg.asks[0]) + cfg.asks[0],
      effort: cfg.effort,
    },
    input.difficulty,
  );

  return {
    id: `p_${input.seed.toString(36)}`,
    seed: input.seed,
    name: rng.pick(FIRST_NAMES),
    age,
    country: country.name,
    countryCode: country.code,
    job: rng.pick(JOBS),
    hobbies: rng.shuffle(HOBBIES).slice(0, rng.int(1, 3)),
    archetype,
    mood,
    style,
    wpm: rng.int(cfg.wpm[0], cfg.wpm[1]),
    facts: buildFacts(rng, age),
    difficulty: input.difficulty,
  };
}

export function personaProfileKey(persona: Persona): string {
  return `${persona.archetype}:${persona.difficulty}`;
}

export function describePersona(persona: Persona): string {
  const styleBits = [
    persona.style.lowercase ? "types all lowercase" : "uses normal casing",
    `${persona.style.punctuation} punctuation`,
    persona.style.effort === "low" ? "low effort" : persona.style.effort === "high" ? "writes a lot" : "medium effort",
    persona.style.emojiRate > 0.15 ? "uses emoji" : "rarely uses emoji",
  ];
  return [
    `${persona.age}yo ${persona.job} from ${persona.country}`,
    `mood: ${persona.mood}`,
    `texting: ${styleBits.join(", ")}`,
    `hobbies: ${persona.hobbies.join(", ")}`,
    `life facts: ${persona.facts.join("; ")}`,
  ].join(". ");
}
