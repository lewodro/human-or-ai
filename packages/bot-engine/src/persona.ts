import type { Difficulty, Persona, PersonaArchetype, TextingStyle } from "@hoa/shared";
import { Rng } from "./rng";

interface Place {
  /** state / province / region or well-known area */
  region: string;
  city: string;
}

interface Country {
  name: string;
  code: string;
  places: Place[];
}

const COUNTRIES: Country[] = [
  {
    name: "United States",
    code: "US",
    places: [
      { region: "Florida", city: "Tampa" },
      { region: "Florida", city: "Orlando" },
      { region: "Texas", city: "Austin" },
      { region: "California", city: "San Diego" },
      { region: "New York", city: "Buffalo" },
      { region: "Illinois", city: "Chicago" },
      { region: "Georgia", city: "Atlanta" },
      { region: "Arizona", city: "Phoenix" },
      { region: "Oregon", city: "Portland" },
      { region: "Ohio", city: "Columbus" },
      { region: "North Carolina", city: "Charlotte" },
      { region: "Colorado", city: "Denver" },
    ],
  },
  {
    name: "United Kingdom",
    code: "GB",
    places: [
      { region: "Greater Manchester", city: "Manchester" },
      { region: "West Yorkshire", city: "Leeds" },
      { region: "Bristol", city: "Bristol" },
      { region: "Scotland", city: "Glasgow" },
      { region: "Wales", city: "Cardiff" },
      { region: "London", city: "Croydon" },
    ],
  },
  {
    name: "Canada",
    code: "CA",
    places: [
      { region: "Ontario", city: "Hamilton" },
      { region: "British Columbia", city: "Vancouver" },
      { region: "Quebec", city: "Montreal" },
      { region: "Alberta", city: "Calgary" },
    ],
  },
  {
    name: "Australia",
    code: "AU",
    places: [
      { region: "Queensland", city: "Brisbane" },
      { region: "New South Wales", city: "Newcastle" },
      { region: "Victoria", city: "Melbourne" },
      { region: "Western Australia", city: "Perth" },
    ],
  },
  {
    name: "Germany",
    code: "DE",
    places: [
      { region: "Bavaria", city: "Munich" },
      { region: "North Rhine-Westphalia", city: "Cologne" },
      { region: "Berlin", city: "Berlin" },
      { region: "Hamburg", city: "Hamburg" },
    ],
  },
  {
    name: "Netherlands",
    code: "NL",
    places: [
      { region: "South Holland", city: "Rotterdam" },
      { region: "North Holland", city: "Amsterdam" },
      { region: "Utrecht", city: "Utrecht" },
    ],
  },
  {
    name: "India",
    code: "IN",
    places: [
      { region: "Maharashtra", city: "Pune" },
      { region: "Karnataka", city: "Bengaluru" },
      { region: "Delhi", city: "New Delhi" },
      { region: "Tamil Nadu", city: "Chennai" },
      { region: "West Bengal", city: "Kolkata" },
    ],
  },
  {
    name: "Brazil",
    code: "BR",
    places: [
      { region: "São Paulo", city: "Campinas" },
      { region: "Rio de Janeiro", city: "Niterói" },
      { region: "Bahia", city: "Salvador" },
      { region: "Pernambuco", city: "Recife" },
    ],
  },
  {
    name: "Nigeria",
    code: "NG",
    places: [
      { region: "Lagos", city: "Lagos" },
      { region: "Rivers", city: "Port Harcourt" },
      { region: "FCT", city: "Abuja" },
      { region: "Oyo", city: "Ibadan" },
    ],
  },
  {
    name: "Philippines",
    code: "PH",
    places: [
      { region: "Cebu", city: "Cebu City" },
      { region: "Metro Manila", city: "Quezon City" },
      { region: "Davao", city: "Davao City" },
    ],
  },
  {
    name: "Sweden",
    code: "SE",
    places: [
      { region: "Stockholm", city: "Stockholm" },
      { region: "Skåne", city: "Malmö" },
      { region: "Västra Götaland", city: "Gothenburg" },
    ],
  },
  {
    name: "Japan",
    code: "JP",
    places: [
      { region: "Osaka", city: "Osaka" },
      { region: "Tokyo", city: "Yokohama" },
      { region: "Kyoto", city: "Kyoto" },
      { region: "Fukuoka", city: "Fukuoka" },
    ],
  },
];

const FIRST_NAMES = [
  "Maya", "Jonas", "Priya", "Deniz", "Sam", "Nia", "Marco", "Lena", "Omar", "Tess",
  "Kai", "Ruth", "Diego", "Anya", "Bilal", "Jo", "Mina", "Theo", "Zara", "Luca",
];

const HOBBIES = [
  "football", "gaming", "cooking", "the gym", "anime", "thrifting", "guitar",
  "hiking", "doomscrolling", "photography", "board games", "running", "baking",
  "basketball", "pottery", "chess", "cycling", "karaoke", "reading thrillers",
  "fixing old bikes",
];

const PETS = ["cat", "dog", "rabbit", "parrot", "hamster"];
const PET_NAMES = ["Miso", "Biscuit", "Nala", "Tofu", "Pepper", "Ozzy", "Luna", "Bean"];
const SKILLS = ["cooking", "Spanish", "bass guitar", "skateboarding", "coding", "pottery", "driving stick"];
const OTHER_CITIES = ["Leeds", "Austin", "Hamilton", "Mannheim", "Porto", "Bristol", "Lagos", "Cebu", "Bergen", "Kyoto", "Delhi", "Recife"];
const FAVORITE_FOODS = ["tacos", "ramen", "pizza", "jollof rice", "pasta", "fried chicken", "sushi", "kebabs", "pancakes"];
const MUSIC = ["indie stuff", "rap", "house", "old rock", "afrobeats", "lo-fi", "pop punk", "reggaeton"];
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
  ["skeptical", 13],
  ["nerdy", 12],
  ["chaotic", 6],
  ["guarded", 11],
];

interface ArchetypeConfig {
  avgWords: [number, number];
  asks: [number, number];
  effort: TextingStyle["effort"];
  lowercase: number;
  emoji: [number, number];
  typo: [number, number];
  wpm: [number, number];
}

const ARCHETYPES: Record<PersonaArchetype, ArchetypeConfig> = {
  "low-effort": { avgWords: [3, 7], asks: [0.05, 0.3], effort: "low", lowercase: 0.82, emoji: [0, 0.05], typo: [0.015, 0.045], wpm: [22, 42] },
  chatty: { avgWords: [10, 20], asks: [0.4, 0.75], effort: "high", lowercase: 0.4, emoji: [0.05, 0.18], typo: [0.01, 0.03], wpm: [45, 78] },
  warm: { avgWords: [7, 14], asks: [0.35, 0.65], effort: "medium", lowercase: 0.5, emoji: [0.06, 0.18], typo: [0.01, 0.03], wpm: [35, 60] },
  skeptical: { avgWords: [4, 11], asks: [0.25, 0.55], effort: "medium", lowercase: 0.6, emoji: [0, 0.06], typo: [0.01, 0.03], wpm: [38, 62] },
  nerdy: { avgWords: [8, 16], asks: [0.3, 0.6], effort: "high", lowercase: 0.45, emoji: [0.02, 0.1], typo: [0.01, 0.03], wpm: [50, 85] },
  chaotic: { avgWords: [4, 13], asks: [0.25, 0.55], effort: "medium", lowercase: 0.72, emoji: [0.06, 0.18], typo: [0.025, 0.07], wpm: [42, 88] },
  guarded: { avgWords: [3, 9], asks: [0.12, 0.4], effort: "low", lowercase: 0.62, emoji: [0, 0.05], typo: [0.01, 0.03], wpm: [26, 48] },
};

interface PersonaTemplate {
  /** What this person is doing right now — subtle, grounded context for the model. */
  situation: string;
  jobs: string[];
  age: [number, number];
  moods: string[];
}

/**
 * A small pool of grounded regular-person personas. One template is picked fresh for
 * every AI round, then combined with a random country/city, texting style and life facts.
 */
export const PERSONA_TEMPLATES: PersonaTemplate[] = [
  {
    situation: "tired college student between classes",
    jobs: ["CS student", "grad student", "nursing student", "barista", "campus library assistant"],
    age: [19, 26],
    moods: ["tired", "bored", "distracted", "sleepy"],
  },
  {
    situation: "bored office worker on a slow afternoon",
    jobs: ["accountant", "data analyst", "customer support rep", "office admin", "marketing assistant"],
    age: [24, 45],
    moods: ["bored", "distracted", "sleepy", "chill"],
  },
  {
    situation: "casual gamer taking a short break",
    jobs: ["junior dev", "warehouse picker", "barista", "graphic designer", "sound engineer"],
    age: [20, 32],
    moods: ["chill", "playful", "tired", "distracted"],
  },
  {
    situation: "night-owl commuter on the way home",
    jobs: ["night-shift nurse", "sound engineer", "line cook", "warehouse picker", "junior dev"],
    age: [22, 40],
    moods: ["tired", "sleepy", "chill", "distracted"],
  },
  {
    situation: "waiting in line for coffee",
    jobs: ["barista", "accountant", "CS student", "graphic designer", "dog walker", "postal worker"],
    age: [20, 45],
    moods: ["bored", "tired", "restless", "chill"],
  },
  {
    situation: "on a lunch break at work",
    jobs: ["electrician", "primary school teacher", "warehouse picker", "accountant", "line cook"],
    age: [24, 50],
    moods: ["tired", "chill", "bored", "stressed"],
  },
  {
    situation: "winding down at home after a long day",
    jobs: ["night-shift nurse", "accountant", "junior dev", "dog walker", "data analyst"],
    age: [23, 48],
    moods: ["tired", "sleepy", "chill", "grumpy"],
  },
  {
    situation: "waiting for a friend to text back",
    jobs: ["CS student", "barista", "retail shift lead", "sound engineer", "grad student"],
    age: [19, 34],
    moods: ["bored", "restless", "chill", "distracted"],
  },
  {
    situation: "killing time on the bus",
    jobs: ["warehouse picker", "primary school teacher", "postal worker", "CS student", "customer support rep"],
    age: [20, 46],
    moods: ["tired", "bored", "sleepy", "distracted"],
  },
  {
    situation: "cooking dinner and killing time",
    jobs: ["line cook", "accountant", "electrician", "junior dev", "retail shift lead"],
    age: [23, 46],
    moods: ["chill", "tired", "stressed", "playful"],
  },
  {
    situation: "procrastinating on chores at home",
    jobs: ["grad student", "graphic designer", "data analyst", "dog walker", "bakery assistant"],
    age: [21, 44],
    moods: ["bored", "distracted", "chill", "restless"],
  },
  {
    situation: "lying in bed not ready to sleep",
    jobs: ["CS student", "junior dev", "barista", "warehouse picker", "sound engineer"],
    age: [19, 36],
    moods: ["sleepy", "tired", "playful", "distracted"],
  },
];

function buildFacts(rng: Rng, age: number, place: Place = { region: "Florida", city: "Tampa" }, job = "barista"): string[] {
  const count = rng.int(4, 5);
  const placeLabel = place.region === place.city ? place.city : `${place.city}, ${place.region}`;
  const pet = `${rng.pick(PETS)} named ${rng.pick(PET_NAMES)}`;
  const pool: string[] = [
    `lives in ${placeLabel}`,
    `has lived in ${place.city} for ${rng.int(1, 9)} years`,
    `works as a ${job}`,
    `has a ${pet}`,
    `works ${rng.pick(["early", "night", "weekend", "double"])} shifts`,
    `is learning ${rng.pick(SKILLS)}`,
    `lives with ${rng.pick(["a roommate", "their parents", "two friends", "their sister", "nobody"])}`,
    `grew up in ${rng.pick(OTHER_CITIES)}`,
    rng.pick(EVENTS),
    `is ${age} and still ${rng.pick(["gets carded", "sleeps with a stuffed animal", "can't drive", "hates phone calls"])}`,
    `has ${rng.int(1, 3)} sibling${rng.chance(0.4) ? "s" : ""}`,
    `plays ${rng.pick(HOBBIES)} most weekends`,
    `favorite food is ${rng.pick(FAVORITE_FOODS)}`,
    `mostly listens to ${rng.pick(MUSIC)}`,
    `is ${rng.pick(["bad", "decent", "obsessed"])} at ${rng.pick(HOBBIES)}`,
  ];
  const picked = rng.shuffle(pool);
  // Always keep a concrete location + one personal detail the model can anchor on.
  const mustHave = [pool[0], pool[3]];
  const rest = picked.filter((fact) => !mustHave.includes(fact));
  return [...mustHave, ...rest].slice(0, count);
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
    return { ...style, typoRate: style.typoRate * 0.8, emojiRate: style.emojiRate * 0.9 };
  }
  return style;
}

export function createPersona(input: { seed: number; difficulty: Difficulty }): Persona {
  const rng = new Rng(input.seed);
  const archetype = rng.weighted(ARCHETYPE_WEIGHTS);
  const cfg = ARCHETYPES[archetype];
  const country = rng.pick(COUNTRIES);
  const place = rng.pick(country.places);
  const template = rng.pick(PERSONA_TEMPLATES);
  const age = rng.int(template.age[0], template.age[1]);
  const mood = rng.pick(template.moods);
  const job = rng.pick(template.jobs);

  const style = difficultyStyle(
    {
      lowercase: rng.chance(cfg.lowercase),
      punctuation: rng.weighted([
        ["minimal", archetype === "low-effort" || archetype === "guarded" ? 5 : 2],
        ["normal", 5],
        ["expressive", archetype === "chatty" ? 3 : 1],
      ]),
      // No forced slang: country-specific words read as caricatures. The LLM gets a
      // grounded situation + tone-mirroring instructions instead.
      slang: [],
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
    region: place.region,
    city: place.city,
    job,
    hobbies: rng.shuffle(HOBBIES).slice(0, rng.int(1, 3)),
    situation: template.situation,
    archetype,
    mood,
    style,
    wpm: rng.int(cfg.wpm[0], cfg.wpm[1]),
    facts: buildFacts(rng, age, place, job),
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
    `${persona.age}yo ${persona.job} from ${persona.city}, ${persona.region} (${persona.country})${persona.situation ? `, ${persona.situation}` : ""}`,
    `mood: ${persona.mood}`,
    `texting: ${styleBits.join(", ")}`,
    `hobbies: ${persona.hobbies.join(", ")}`,
    `life facts: ${persona.facts.join("; ")}`,
  ].join(". ");
}
