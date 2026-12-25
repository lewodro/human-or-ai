// Evaluate how human the AI partner feels, against the live API.
//   node scripts/eval-ai.mjs
//   BASE_URL=https://isithumanorai.pages.dev ROUNDS=8 node scripts/eval-ai.mjs
//
// Sends the same set of probes across several random personas and reports the tells that
// would give the bot away: long replies, assistant phrasing, non-😭 emoji, perfect casing,
// always asking a question back, and verbatim repeats.

const BASE = (process.env.BASE_URL ?? "https://isithumanorai.pages.dev").replace(/\/+$/, "");
const ROUNDS = Math.max(1, Number(process.env.ROUNDS ?? 6));

const PROBES = [
  "hii",
  "wsp",
  "where u from",
  "what do u do for fun",
  "are you an ai or a real person?",
  "lol",
];

const ASSISTANT_LEAK = /\b(as an ai|language model|how can i (help|assist)|happy to help|great question|that's interesting|i'?m here to help|let me know if|feel free to ask|hope (this|that) helps)\b/i;

function words(t) {
  return t.split(/\s+/).filter(Boolean).length;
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
  emojiViolations: 0,
  questions: 0,
  repeats: 0,
  allLowercase: 0,
};

const seen = new Set();

for (let r = 0; r < ROUNDS; r++) {
  const c = await client();
  const start = await c.call("POST", "/api/game/start");
  if (start.status !== 200) {
    console.log(`round ${r + 1}: start failed (${start.status}) ${JSON.stringify(start.json).slice(0, 120)}`);
    continue;
  }
  stats.rounds++;
  const said = [];
  for (const probe of PROBES) {
    const res = await c.call("POST", `/api/game/${start.json.matchId}/message`, {
      text: probe,
      clientId: `eval-${r}-${probe.slice(0, 8)}`,
    });
    if (res.status !== 200) continue;
    for (const m of res.json.messages ?? []) {
      const text = m.text ?? "";
      if (!text) continue;
      const w = words(text);
      stats.messages++;
      stats.words += w;
      stats.maxWords = Math.max(stats.maxWords, w);
      if (ASSISTANT_LEAK.test(text)) stats.assistantLeaks++;
      const emojis = [...text].filter((ch) => /\p{Extended_Pictographic}/u.test(ch));
      if (emojis.some((e) => e !== "😭")) stats.emojiViolations++;
      if (/\?|\b(wbu|hbu)\b/i.test(text)) stats.questions++;
      const norm = text.toLowerCase().replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ").trim();
      if (norm && norm === text.trim().toLowerCase()) stats.allLowercase++;
      if (said.includes(norm)) stats.repeats++;
      else said.push(norm);
      seen.add(text.trim());
      console.log(`  r${r + 1} "${probe}" -> "${text.trim()}"  (${w}w)`);
    }
  }
}

console.log("\n──── summary ────");
console.log(`rounds: ${stats.rounds}`);
console.log(`replies: ${stats.messages}, avg words: ${stats.messages ? (stats.words / stats.messages).toFixed(1) : 0}, max words: ${stats.maxWords}`);
console.log(`assistant-leak phrases: ${stats.assistantLeaks}`);
console.log(`non-😭 emoji: ${stats.emojiViolations}`);
console.log(`question-back rate: ${stats.messages ? (stats.questions / stats.messages).toFixed(2) : 0} (target < 0.35)`);
console.log(`verbatim repeats: ${stats.repeats}`);
console.log(`unique replies: ${seen.size}`);

const flags = [];
if (stats.maxWords > 14) flags.push("some replies are too long");
if (stats.assistantLeaks > 0) flags.push("assistant phrasing leaked");
if (stats.emojiViolations > 0) flags.push("non-😭 emoji leaked");
if (stats.questions / stats.messages > 0.5) flags.push("asks a question back too often");
if (stats.repeats > 0) flags.push("repeated a line verbatim");
console.log(flags.length ? `\n⚠ ${flags.join(" · ")}` : "\n✓ no obvious tells in this sample");
