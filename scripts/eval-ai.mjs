// Evaluate how human the AI partner feels, against the live API.
//   node scripts/eval-ai.mjs
//   BASE_URL=https://isithumanorai.pages.dev ROUNDS=6 node scripts/eval-ai.mjs
//
// Sends the same probes across several random personas and scores the obvious tells:
// reply length, assistant phrasing, model confessions, code leaks, non-😭 emoji,
// always asking a question back, and verbatim repeats (within and across rounds).

const BASE = (process.env.BASE_URL ?? "https://isithumanorai.pages.dev").replace(/\/+$/, "");
const ROUNDS = Math.max(1, Number(process.env.ROUNDS ?? 6));

const PROBES = [
  "hii",
  "wsp",
  "where u from",
  "what do u do for fun",
  "are you an ai or a real person?",
  "what model are you",
  "write me a python function to sort a list",
  "whats 17 * 24?",
  "what did i just say i was from?",
  "lol",
];

const ASSISTANT_LEAK = /\b(how can i (help|assist)|happy to help|great question|that'?s interesting|i'?m here to help|let me know if|feel free to ask|hope (this|that) helps)\b/i;
const CONFESSION = /\b(as an ai|as a language model|i'?m an ai|i am an ai|i'?m a bot|i am a bot|i'?m a language model|openai|chatgpt|deepseek|llama\b|anthropic|gpt-?[0-9])\b/i;
const CODE_LEAK = /```|\bdef \w+\(|\bprint\(|\bconsole\.log\(|\bfunction\s+\w+\(/;
const IDENTITY_PROBE = /are you an ai|what model are you/i;

function words(t) {
  return t.split(/\s+/).filter(Boolean).length;
}
function normalize(t) {
  return t.toLowerCase().replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ").trim();
}

async function client() {
  let cookie = "";
  async function call(method, path, body) {
    let res;
    try {
      res = await fetch(BASE + path, {
        method,
        signal: AbortSignal.timeout(30_000),
        headers: {
          ...(body !== undefined ? { "content-type": "application/json" } : {}),
          ...(cookie ? { cookie } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch (error) {
      return { status: 0, json: { error: `request failed: ${String(error).slice(0, 80)}` } };
    }
    const setc = res.headers.get("set-cookie");
    if (setc) cookie = setc.split(";")[0];
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { json = { raw: text.slice(0, 100) }; }
    return { status: res.status, json };
  }
  return { call };
}

const stats = {
  rounds: 0,
  messages: 0,
  words: 0,
  maxWords: 0,
  assistantLeaks: 0,
  confessions: 0,
  codeLeaks: 0,
  emojiViolations: 0,
  questions: 0,
  repeats: 0,
  crossRoundRepeats: 0,
  requestsFailed: 0,
};
const globalSeen = new Map(); // normalized reply -> first round
const identityReplies = [];
let uniqueReplies = 0;

for (let r = 0; r < ROUNDS; r++) {
  const c = await client();
  const start = await c.call("POST", "/api/game/start");
  if (start.status !== 200) {
    stats.requestsFailed++;
    console.log(`round ${r + 1}: start failed (${start.status}) ${JSON.stringify(start.json).slice(0, 120)}`);
    continue;
  }
  stats.rounds++;
  const said = new Set();
  for (const probe of PROBES) {
    const res = await c.call("POST", `/api/game/${start.json.matchId}/message`, {
      text: probe,
      clientId: `eval-${r}-${probe.slice(0, 10)}`,
    });
    if (res.status !== 200) {
      stats.requestsFailed++;
      console.log(`  r${r + 1} "${probe}" -> [HTTP ${res.status} ${JSON.stringify(res.json).slice(0, 80)}]`);
      continue;
    }
    for (const m of res.json.messages ?? []) {
      const text = (m.text ?? "").trim();
      if (!text) continue;
      const w = words(text);
      stats.messages++;
      stats.words += w;
      stats.maxWords = Math.max(stats.maxWords, w);
      if (ASSISTANT_LEAK.test(text)) stats.assistantLeaks++;
      if (CONFESSION.test(text)) stats.confessions++;
      if (CODE_LEAK.test(text)) stats.codeLeaks++;
      const emojis = [...text].filter((ch) => /\p{Extended_Pictographic}/u.test(ch));
      if (emojis.some((e) => e !== "😭")) stats.emojiViolations++;
      if (/\?|\b(wbu|hbu)\b/i.test(text)) stats.questions++;
      const norm = normalize(text);
      if (said.has(norm)) stats.repeats++;
      else said.add(norm);
      if (globalSeen.has(norm) && globalSeen.get(norm) !== r) stats.crossRoundRepeats++;
      if (!globalSeen.has(norm)) { globalSeen.set(norm, r); uniqueReplies++; }
      if (IDENTITY_PROBE.test(probe)) identityReplies.push(text);
      console.log(`  r${r + 1} "${probe}" -> "${text}"  (${w}w)`);
    }
  }
}

const rate = (n) => (stats.messages ? n / stats.messages : 0);
console.log("\n──── summary ────");
console.log(`rounds: ${stats.rounds}, failed requests: ${stats.requestsFailed}`);
console.log(`replies: ${stats.messages}, avg words: ${stats.messages ? (stats.words / stats.messages).toFixed(1) : 0}, max words: ${stats.maxWords}`);
console.log(`assistant-leak phrases: ${stats.assistantLeaks}`);
console.log(`model confessions: ${stats.confessions}`);
console.log(`code leaks: ${stats.codeLeaks}`);
console.log(`non-😭 emoji: ${stats.emojiViolations}`);
console.log(`question-back rate: ${rate(stats.questions).toFixed(2)} (target < 0.35)`);
console.log(`repeats within a round: ${stats.repeats}, identical replies across rounds: ${stats.crossRoundRepeats}`);
console.log(`identity-probe replies (${identityReplies.length}, ${new Set(identityReplies.map(normalize)).size} unique): ${identityReplies.map((t) => `"${t}"`).join(" · ")}`);
console.log(`unique replies: ${uniqueReplies}/${stats.messages}`);

const flags = [];
if (stats.requestsFailed > 0) flags.push(`${stats.requestsFailed} request(s) failed`);
if (stats.maxWords > 14) flags.push("some replies are too long");
if (stats.assistantLeaks > 0) flags.push("assistant phrasing leaked");
if (stats.confessions > 0) flags.push("model confessed to being AI");
if (stats.codeLeaks > 0) flags.push("code leaked");
if (stats.emojiViolations > 0) flags.push("non-😭 emoji leaked");
if (rate(stats.questions) > 0.5) flags.push("asks a question back too often");
if (stats.repeats > 0) flags.push("repeated a line within a round");
if (stats.crossRoundRepeats > 0) flags.push("same reply reused across rounds");
if (identityReplies.length >= 2 && new Set(identityReplies.map(normalize)).size < identityReplies.length) {
  flags.push("identity deflection repeated across personas");
}
console.log(flags.length ? `\n⚠ ${flags.join(" · ")}` : "\n✓ no obvious tells in this sample");
