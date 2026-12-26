<div align="center">

  <h1>Human or AI</h1>

  <p><strong>60 seconds. One anonymous stranger. One question: human, or AI?</strong></p>

  <p>
    <img alt="Next.js 15.5" src="https://img.shields.io/badge/Next.js-15.5-242420?style=flat-square&logo=nextdotjs&logoColor=white" />
    <img alt="React 19" src="https://img.shields.io/badge/React-19-242420?style=flat-square&logo=react&logoColor=61DAFB" />
    <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-242420?style=flat-square&logo=tailwindcss&logoColor=38BDF8" />
    <img alt="TypeScript 5.9" src="https://img.shields.io/badge/TypeScript-5.9-242420?style=flat-square&logo=typescript&logoColor=3178C6" />
    <img alt="Tests: 148 passing" src="https://img.shields.io/badge/tests-148_passing-D9EF9C?style=flat-square&labelColor=242420" />
    <img alt="Status: live beta" src="https://img.shields.io/badge/status-live_beta-B9B4F5?style=flat-square&labelColor=242420" />
  </p>
</div>

---

**Human or AI** is a browser party game for the AI era. You get matched into a private chat
with an anonymous stranger for 60 seconds. Talk about anything — then bet on whether you were
talking to a person or a machine, and how sure you are. The reveal shows what actually happened,
which tells gave it away (or didn't), and how your instincts move your rating.

No account. No download. Free to play. 18+.

> **Play:** **https://isithumanorai.pages.dev**
>
> Also reachable at **https://human-or-ai.humanorai.workers.dev** (the Worker itself).
>
> Standalone deployment on the owner's **Cloudflare Workers** account (not connected to any
> other project or domain). The app is built with `@opennextjs/cloudflare` and runs as a Worker
> (`human-or-ai`) with a custom entry `worker.ts`, a SQLite-backed Durable Object, and Workers AI
> replies. **`isithumanorai.pages.dev`** is a Cloudflare Pages project with a thin `_worker.js`
> proxy that forwards every request to the Worker, so the game has a clean `pages.dev` address
> for X. Exact `humanorai.pages.dev` is already taken globally, and `humanorai.workers.dev` is
> not assignable because Workers URLs are always `<worker>.<account-subdomain>.workers.dev`.
> Full steps are in [`docs/deployment.md`](docs/deployment.md).

---

## Screenshots

| | |
| --- | --- |
| **Landing** — warm-paper editorial look, original characters, interactive example chat | **The reveal** — clear verdict, score, persona, tells, share cards |
| ![Landing page](docs/screenshots/01-landing-desktop.png) | ![Correct reveal](docs/screenshots/12-reveal-correct-desktop.png) |
| **Decision** — pick human or AI, set confidence 50–100% | **Leaderboard** — all time, this week, my country |
| ![Guess screen](docs/screenshots/10-guess-selected-desktop.png) | ![Leaderboard](docs/screenshots/17-leaderboard-desktop.png) |
| **Mobile chat** — one-screen conversation with keyboard-safe composer | **Dark theme** — equally polished, persisted across visits |
| ![Mobile chat](docs/screenshots/08-conversation-mobile.png) | ![Dark reveal](docs/screenshots/31-reveal-dark.png) |
| **Share card** — downloadable 1200×630 and 1080×1080 PNGs, generated in the browser | **Insights** — aggregate tells and persona stats from real rounds |
| ![Share card](docs/screenshots/16-share-card-wide.png) | ![Insights](docs/screenshots/19-insights-desktop.png) |
| **Human vs. human** — two real players, live messages and typing indicator | **Human reveal** — partner: human, zero-sum Elo between the two players |
| ![Human chat](docs/screenshots/32-human-chat-a.png) | ![Human reveal](docs/screenshots/34-human-reveal-a.png) |
| **Shareable result page** — stateless `/r?…` link tells the whole round and challenges the visitor | **Dynamic OG card** — `/api/og?…` renders the exact result for X link previews |
| ![Share result page](docs/screenshots/35-share-result-desktop.png) | ![Dynamic OG card](docs/screenshots/36-share-og-ai-fooled.png) |

More captures live in [`docs/screenshots/`](docs/screenshots) — 52 images covering the full journey
on desktop, mobile, landscape, 320–1920 px widths, dark theme, human-vs-human chat and reveal,
share result pages, dynamic OG cards, challenge entry, empty states, and error pages. The dark
theme header includes the animated sun/moon switch.

---

## How a round works

1. **Meet a stranger.** Press *Play*. You enter the 60-second matchmaking wait: if another
   person presses *Play* at the same time, the two of you are paired and chat live. If nobody
   joins within 4 seconds, you're matched with an AI partner. No profile, no name, no photo.
2. **Talk.** Send messages from the composer, tap a starter, or just watch. A human replies
   with a live typing indicator; an AI partner types, pauses, makes typos, and occasionally
   double-texts. Real humans are real people — both sides can guess Human or AI, and both can
   be right or wrong.
3. **Decide.** When the timer ends — or you end the chat early — choose **Human** or **AI** and set
   your confidence from 50% to 100%.
4. **Reveal.** A short choreographed reveal tells you the truth, the score, the persona behind the
   screen, and which tells were present. Then share the result or play again.

Every round is scored and rated server-side, and your result becomes a shareable link
(`/r?…` with its own OG card and X copy), a text post, or a ready-to-post PNG card.

---

## What's inside

### The game
- **Full journey**: landing → matchmaking → 60-second chat → decision → reveal → share → replay.
- **Real LLM partners that text like people**: every AI reply — including the opener — comes
  from a real model when one is configured. Provider order is: explicit `LLM_PROVIDER` →
  **DeepSeek Chat API** (`DEEPSEEK_API_KEY`, model `deepseek-chat`) → Cloudflare **Workers AI**
  (the `AI` binding, default `@cf/meta/llama-3.1-8b-instruct-fp8-fast`) → other provider keys →
  scripted fallback. Token use is deliberately small: `max_tokens` 60 (openers 20), only the
  last **8 chat messages** as a sliding window, and a compact ~300-word system prompt with no
  duplicated transcript. On Workers, add the key with
  `npx wrangler secret put DEEPSEEK_API_KEY`; without it the `AI` binding is used. The engine
  mirrors the player's casing, punctuation, energy and length, answers the actual question,
  rarely asks one back (never twice in a row), and remembers what you said. On failure (missing
  key, timeout, empty reply) a persona-aware scripted fallback keeps the game playable.
- **Hard by default**: new players start on the `hard` tier (full human messiness — typos,
  pauses, casual lowercase, rare emoji). After 3 games the tier adapts to recent accuracy:
  ≥ 68% stays `hard`, ≤ 40% drops to `easy`, otherwise `medium`. Medium's humanizer dampening
  was also raised (typo multiplier 0.8, emoji 0.9) so the middle tier is not a giveaway either.
- **Human vs. human**: two players who press *Play* within 4 seconds are paired through the
  app's HTTP matchmaking queue (`/api/match/queue`), exchange live messages with a typing
  indicator, can refresh without losing the chat, and vote on each other (truth = human,
  zero-sum Elo between the two players). On Workers, the queue and matches live in the shared
  Durable Object, so pairing works across isolates.
- **Grounded bot personas**: a pool of 20 regular-person situations (tired college student
  between classes, bored office worker, casual gamer on a break, night-owl commuter, waiting
  for coffee, lunch break, lying in bed, on a smoke break, stuck on hold, …) is sampled fresh
  every AI round and combined with a random country/city, consistent job/age/mood, seeded life
  facts, texting style and difficulty tier — plus **per-persona typing quirks** (“never uses
  periods”, “uses 'rn'/'tbh'”, “answers in fragments”, “double-texts when bored”) so the
  *voice* differs, not just the facts. No caricatures and **no forced slang injection**.
- **Humanizer**: caps length, strips markdown, mirrors the player's casing/punctuation when
  tone is provided (falling back to persona style), applies typos, occasional `*corrections`,
  the crying emoji 😭 only, and double-texts. Assistant phrases (“How can I help”, “Happy to
  help”, “Great question”, “Hope this helps”) trigger a human fallback line.
- **Typing latency**: reading time, thinking time, WPM, pauses, deleted/retyped messages, and rare
  distractions — with real model latency subtracted, plus a small length-scaled post-model pause
  (≈0.55–1.6s) so replies never pop in instantaneously when the API returns.
- **In-character resilience**: prompt injection, identity probes, coding/math requests, and spam
  get answered in character without breaking the illusion.
- **Motion with care**: springy message bubbles, matching radar/sweep animation, staggered
  reveals, confetti burst, guess-card springs, urgent timer pulse, and a typing indicator —
  all disabled or shortened under `prefers-reduced-motion`. The dark-mode control in the header
  is a sliding pill switch: the knob springs between sun and moon, the icon cross-fades and
  rotates in, and the icons sit at opposite ends of the track. It is a real
  `role="switch"` with `aria-checked` and an updated label, and snaps instantly under reduced
  motion.
- **Durable shared state on Workers**: a single SQLite-backed `GameWorld` Durable Object owns
  sessions, matches (including serialized conversation memory and cached AI turns), the human
  queue, votes, persona Elo, reports, and analytics. Routes talk to it through a per-request
  stub; on plain Node and `next dev` the same rules run on an in-process store.
- **Server-authoritative timing and scoring.** The browser never sees the partner's identity,
  persona, difficulty, or provider before the vote.

### Fair play
- Confidence-weighted scoring: correct guesses earn `+100 × c × m`, wrong guesses lose
  `−50 × c × m`, where `c` is confidence (0.5–1.0) and `m = 1 + 0.1 × min(streak, 5)`.
- Elo (K = 32) against a persona profile (`archetype:difficulty`), so hard-to-read personas rise as
  they fool people.
- Idempotent message sends (`clientId`), reload-safe rounds via a server state endpoint, one active
  match per session, fixed-window rate limits, daily token budgets, and shadow-banning for repeated
  sub-1.5-second high-confidence votes. Rate limits and token budgets are still per-isolate on
  Workers (see [Known limitations](#known-limitations)); the **paid-AI daily call cap** is the
  exception — it lives in the Durable Object and is global across isolates.
- **Spend guardrail.** A global cap of **2,500 paid-model calls per UTC day**
  (`AI_DAILY_TURN_LIMIT`, persisted per day in the Durable Object) counts every DeepSeek opener
  and reply. Past the cap, rounds seamlessly switch to the free Workers AI binding (then the
  scripted reply), so a viral spike cannot run up the bill. Worst case at 60-token cap and an
  8-message window is roughly **$1–3 per day** even if every call misses the prompt cache —
  comfortably under $10 for two days.
- **Security defaults.** `GET /api/analytics` returns **404 unless `ADMIN_TOKEN` is set** and
  matches (query `?token=`, `x-admin-token`, or `Authorization: Bearer`). The anonymous session
  cookie is `HttpOnly; SameSite=Lax` and gains `Secure` on HTTPS. Client IPs come from
  Cloudflare's `cf-connecting-ip` first, so rate limits are per user rather than one shared
  "local" bucket.

### Sharing & social
- **Stateless shareable result pages** at `/r?t=…&g=…&c=…&p=…&s=…&d=…&a=…&pl=…&yl=…`: the whole
  result (truth, guess, confidence, score, rating change, accuracy and both last chat lines) is
  encoded in the URL, so a shared link needs no store lookup and keeps working across restarts,
  redeploys and instances. Invalid or missing params render a generic 60-second challenge (200).
- **Dynamic OG cards** at `/api/og?…` (`next/og` `ImageResponse`, 1200×630): per-result title,
  "IT WAS AI." / "IT WAS HUMAN." verdict, `CALLED IT` / `GOT FOOLED` pill, both chat bubbles,
  score line, character art and the request host. Fonts are read from `public/fonts/` through the
  Workers `ASSETS` binding (HTTP fallback on Node). Falls back to `/og.png` if rendering fails.
- **Transcript-backed share copy**: the reveal's share panel shows a live preview of the card
  and builds the post from the round — hook ("I was 90% sure it was human. It was AI."), the
  partner's last message as the quote, points/streak/rating, and "Can you tell who's real?
  60 seconds, one stranger." The tweet body is capped for X (≤ 280 incl. the 23-char link
  allowance) and the link is sent in X's separate `url` parameter so the card unfurls.
- **Challenge-flavored entry**: every `/r` CTA points to `/play?ref=share`, which greets the
  visitor with "Someone thinks you can't tell." and a *Take the challenge* button.
- Browser-generated **1080×1080 square** and **1200×630 wide** PNG share cards listing the hook,
  verdict, badge, last messages, score and host.
- Copy text (hook + quote + link), copy link, native share sheet where supported, and a prefilled
  X/Twitter intent.
- Share and metadata URLs use the current origin in the browser; on the server they use
  `NEXT_PUBLIC_APP_URL` (code default `https://isithumanorai.pages.dev`; the live Worker is
  built with the same origin).

### Rankings & stats
- **Leaderboard** with All time, This week, and My country tabs, anonymous handles, and honest
  empty states (no seeded players in production).
- **Insights** page: rounds counted, overall accuracy, average decision time, accuracy by
  difficulty, persona fooled-rates, tell correlations, and adversarial probes tried — with explicit
  "correlation, not proof" framing and a reminder that sample sizes are small.

### Craft & accessibility
- **"Playful intelligence" design system**: warm paper, ink, peach for human, lavender for AI, lime
  for success, coral for error — with a full dark theme, no flash on load, and an animated header
  switch that persists your choice.
- **Typography**: Space Grotesk Variable for display, DM Sans Variable for body, both self-hosted
  through `@fontsource-variable`.
- Original wordmark `humanorai.` with a split-circle `o`, plus two original SVG characters used
  across the hero, favicon, matchmaking, chat, reveal, and share cards.
- `prefers-reduced-motion` support (reveal choreography is skipped, decorative loops stop), skip
  link, visible focus rings, semantic headings, ARIA radio semantics for the guess cards, a
  labelled switch for the theme toggle, and 44 px touch targets on mobile.
- 18+ age gate with remembered consent and plain-language [Terms & safety](apps/web/app/terms/page.tsx).

### Safety & privacy
- No accounts: an anonymous cookie session holds your handle, rating, and country.
- Profanity filter, link stripping, 280-character cap, report reasons, rate-limited endpoints.
- Pre-vote state endpoint returns messages and timing only — never persona, difficulty, or truth.
- API responses for messages expose only `{ text, latency }`; the reveal is computed server-side.
- On Workers, game data lives in the `GAME_WORLD` Durable Object and survives restarts. The
  Terms' 30-day log-retention statement is not yet backed by a scheduled deletion job — matches
  are capped at 300 (oldest evicted) and votes at 5,000 (oldest dropped). See
  [Known limitations](#known-limitations).

---

## Tech stack

| Layer | Choice | Version |
| --- | --- | --- |
| Framework | Next.js App Router | 15.5.31 |
| UI | React / React DOM | 19.3.1 |
| Language | TypeScript (strict) | 5.9.3 |
| Styling | Tailwind CSS v4 (`@tailwindcss/postcss`) | 4.3.5 |
| Animation | motion | 15.0.3 |
| Icons | lucide-react | 1.93.0 |
| Fonts | `@fontsource-variable/space-grotesk`, `@fontsource-variable/dm-sans` | 5.3.1 |
| Unit tests | Vitest | 2.1.9 |
| Browser checks | Playwright (system Chrome) | 1.66.0 |
| Package manager | pnpm workspace | 9.15.0 |
| Hosting | Cloudflare Workers via `@opennextjs/cloudflare` + Wrangler | 1.21.2 / 4.176.2 |
| Shared state | Durable Object `GameWorld` (SQLite-backed storage, `GAME_WORLD` binding) | Workers runtime |
| AI on Workers | Workers AI binding `AI` (`@cf/meta/llama-3.1-8b-instruct-fp8-fast`) | Workers runtime |

---

## Repository layout

```
human-or-ai/
├── apps/
│   ├── web/                      # Next.js 15 app (the game) + Cloudflare Worker entry
│   │   ├── app/
│   │   │   ├── page.tsx          # landing
│   │   │   ├── play/             # game screen (`?ref=share` → challenge copy)
│   │   │   ├── r/                # stateless shared-result page (+ OG/Twitter metadata)
│   │   │   ├── leaderboard/      # rankings
│   │   │   ├── insights/         # aggregate stats
│   │   │   ├── terms/            # terms & safety
│   │   │   ├── manifest.ts, robots.ts, sitemap.ts
│   │   │   └── api/              # game, match queue, typing, leaderboard, analytics, report, og
│   │   ├── components/
│   │   │   ├── brand/            # Logo, Characters, HeroScene
│   │   │   ├── game/             # chat, guess, reveal, share card, errors
│   │   │   ├── share/            # /r result view + generic challenge fallback
│   │   │   ├── site/             # header (with ThemeToggle), footer
│   │   │   ├── ui/               # Button, SpeechBubble, States
│   │   │   └── ThemeProvider, ThemeToggle, AgeGate, ExampleChat, LeaderboardTabs
│   │   ├── lib/                  # game state machine, store, Durable Object, engine, safety, viral share
│   │   │   ├── store.ts          # pure game rules (MemoryStore, castVote, queue, analytics)
│   │   │   ├── game-world.ts     # GameWorld Durable Object + RPC + persistence
│   │   │   ├── store-runtime.ts  # per-request DO stub client / local store fallback
│   │   │   ├── match-codec.ts    # serialization across DO RPC boundaries
│   │   │   └── engine.ts         # Workers AI binding → provider (or external provider)
│   │   ├── worker.ts             # custom Worker entry: GameWorld export + OpenNext fetch
│   │   ├── wrangler.jsonc        # Worker config: DO binding/migration, AI, ASSETS, vars
│   │   ├── open-next.config.ts   # OpenNext Cloudflare defaults (no R2 cache bucket needed)
│   │   ├── public/fonts/         # TTFs served as assets and read by /api/og via ASSETS
│   │   ├── public/_headers       # immutable cache headers for /_next/static/*
│   │   ├── types/cloudflare-runtime.d.ts  # minimal ambient types for `cloudflare:workers`
│   │   └── tests/                # 64 Vitest tests for web-layer logic, provider choice, codec, vote store
│   └── ws/                       # Optional WebSocket relay scaffold (not used by the web client)
├── packages/
│   ├── shared/                   # types, scoring, Elo, WS protocol
│   ├── bot-engine/               # persona, prompt, humanizer, latency, memory, providers
│   └── db/                       # Postgres schema + Redis helpers (scaffolded, optional)
├── docs/
│   ├── bot-engine.md             # how the AI personas are built
│   ├── deployment.md             # Cloudflare Workers, Durable Object, Workers AI, launch notes
│   ├── phases.md                 # roadmap and current state
│   ├── screenshots/              # verified captures
│   └── verification-report.json  # machine-readable browser check output
├── scripts/
│   ├── shots.mjs                 # Playwright verification + screenshot suite
│   └── assets.mjs                # generates apple-icon.png and og.png
├── docker-compose.yml            # optional Postgres + Redis
└── .env.example
```

---

## Quickstart

**Requirements:** Node 20+ and pnpm 9+ (pinned to `pnpm@9.15.0`). The verification scripts use
your installed Google Chrome via Playwright's `channel: "chrome"`.

```bash
git clone https://github.com/lewodro/human-or-ai.git
cd human-or-ai

pnpm install

# Next.js reads .env.local from apps/web
cp .env.example apps/web/.env.local

pnpm dev          # http://localhost:3000
```

That's it. With no API key the bot engine uses a persona-aware scripted fallback, so every
round works offline. To play against a real LLM, set `DEEPSEEK_API_KEY` in
`apps/web/.env.local` — DeepSeek Chat (`deepseek-chat`) is preferred whenever that key exists.
Other supported providers (`OPENAI_API_KEY`, `OPENROUTER_API_KEY`, `GROQ_API_KEY`, or
`LLM_PROVIDER=ollama` with `OLLAMA_MODEL=qwen2.5:3b`) still work if you prefer them.

Production build:

```bash
pnpm build
pnpm start        # next start on :3000
```

> Do not run `next dev` and `next start` (or `wrangler dev`) against the same working copy at
> the same time — all write to `apps/web/.next` / `apps/web/.open-next`, and the dev server
> will invalidate production chunks.

Cloudflare Workers preview (real `GAME_WORLD` Durable Object + `AI`/`ASSETS` bindings):

```bash
pnpm --filter @hoa/web exec opennextjs-cloudflare build
cd apps/web && WRANGLER_HIDE_BANNER=true pnpm exec wrangler dev --port 3001 --local
```

Run the browser suite against it with `BASE_URL=http://localhost:3001 pnpm test:e2e`.
For offline local Workers testing, put `LLM_PROVIDER=canned` in `apps/web/.dev.vars`
(Workers AI is not emulated locally). Deployment steps are in
[`docs/deployment.md`](docs/deployment.md).

Optional Postgres/Redis (scaffolded, not required by the in-memory game server):

```bash
docker compose up -d postgres redis
pnpm db:migrate
```

---

## Environment variables

Copy `.env.example` to `apps/web/.env.local` for local development. Server-only secrets are never
imported into client components. On Cloudflare, `AI`, `ASSETS`, and `GAME_WORLD` are bindings in
`apps/web/wrangler.jsonc`, not env vars; `WORKERS_AI_MODEL` and `SEED_DEMO` are Worker vars there.

| Variable | Default | Used by | Purpose |
| --- | --- | --- | --- |
| `LLM_PROVIDER` | auto-detected from keys, else `canned` | web | `deepseek` \| `openai` \| `openrouter` \| `groq` \| `openai-compatible` \| `ollama` \| `canned` \| `workers-ai`/`auto`. On Workers auto order is: `DEEPSEEK_API_KEY` → `AI` binding → other keys → `canned` |
| `WORKERS_AI_MODEL` | `@cf/meta/llama-3.1-8b-instruct-fp8-fast` | Workers var | Workers AI fallback model invoked through `env.AI.run(model, { messages, max_tokens, temperature })` when no DeepSeek key is configured |
| `DEEPSEEK_API_KEY` / `DEEPSEEK_BASE_URL` / `DEEPSEEK_MODEL` | — / `https://api.deepseek.com` / `deepseek-chat` | web (server) | **Preferred provider when set.** DeepSeek Chat API (`/chat/completions`). On Workers add it as a secret: `cd apps/web && npx wrangler secret put DEEPSEEK_API_KEY` |
| `OPENAI_API_KEY` / `OPENAI_MODEL` / `OPENAI_BASE_URL` | — / `gpt-4o-mini` / OpenAI default | web (server) | OpenAI or any OpenAI-style endpoint |
| `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` | — / `openai/gpt-4o-mini` | web (server) | OpenRouter |
| `GROQ_API_KEY` / `GROQ_MODEL` | — / `llama-3.3-70b-versatile` | web (server) | Groq |
| `LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL` | — | web (server) | Generic OpenAI-compatible endpoint (Together, LM Studio, vLLM, custom…) |
| `OLLAMA_BASE_URL` / `OLLAMA_MODEL` | `http://localhost:11434` / `llama3.1` | web (server) | Local model provider (`LLM_PROVIDER=ollama`) |
| `LLM_TIMEOUT_MS` / `LLM_MAX_TOKENS` | `8000` / `60` | web / Worker var | Per-reply guardrails; 60 output tokens keeps replies to one short line (openers use 20, history window is 8 messages) |
| `AI_DAILY_TURN_LIMIT` | `2500` | Worker var | Global cap on paid-model calls (DeepSeek) per UTC day, persisted in the Durable Object. Past the cap the free Workers AI binding answers so spend stays bounded |
| `DAILY_TOKEN_BUDGET` | `2000000` | web | Global daily token cap (in-process per isolate) |
| `DAILY_TOKEN_BUDGET_PER_IP` | `200000` | web | Per-IP daily token cap (in-process per isolate) |
| `NEXT_PUBLIC_APP_URL` | code default `https://isithumanorai.pages.dev`; `.env.example` sets `http://localhost:3000`; live Worker built with `https://isithumanorai.pages.dev` | web | Canonical origin for metadata, sitemap, `/r` canonical + OG image URLs, server-side share links. Set it **at build time** to the public origin or X cards point at the wrong host |
| `ADMIN_TOKEN` | — | web / Worker secret | Gates `GET /api/analytics`. The endpoint is **closed (404) unless this is set**; send it as `?token=`, `x-admin-token`, or `Authorization: Bearer` |
| `SEED_DEMO` | `false` in production unless set | web / Worker var | When `true` (or non-production unset), seeds demo leaderboard rows. `.env.example` copies `true` for local dev — the Worker sets `"false"` |
| `NEXT_PUBLIC_WS_URL` / `WS_PORT` | `ws://localhost:8787` / `8787` | ws | Optional relay scaffold; unused by the web client (which uses `/api/match/queue`) |
| `DATABASE_URL` / `REDIS_URL` | local compose values | db scripts | Reserved; not wired into the web routes |
| Cloudflare bindings `AI`, `ASSETS`, `GAME_WORLD` | `wrangler.jsonc` | Worker | Workers AI, static assets, Durable Object namespace (`GameWorld`) |

> **Production note:** `SEED_DEMO` defaults to on when `NODE_ENV` is not `production` and off in
> production — **unless** `SEED_DEMO=true` is explicitly set. Because `.env.example` ships with
> `SEED_DEMO=true` for local convenience, always set `SEED_DEMO=false` in production (the Worker
> config already does) so demo handles (`late-moth-204`, …) never appear on a real leaderboard.

---

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Start the Next.js dev server on `:3000` (in-process store, no DO) |
| `pnpm build` | Production build of `apps/web` |
| `pnpm start` | Serve the production build on Node |
| `pnpm --filter @hoa/web preview` | OpenNext build + local Workers preview (`opennextjs-cloudflare preview`) |
| `pnpm --filter @hoa/web deploy:cf` | OpenNext build + deploy to a logged-in Cloudflare account |
| `pnpm dev:ws` | Optional standalone WebSocket relay on `:8787` (scaffold; not used by web) |
| `pnpm test` | Run all workspace unit tests (Vitest) |
| `pnpm typecheck` | Type-check all workspaces |
| `pnpm test:e2e` | Playwright verification + screenshot suite against `BASE_URL` (default `http://localhost:3000`) |
| `pnpm eval:ai` | Send casual + adversarial probes (`are you an ai`, `what model are you`, `write me a python function…`, `whats 17 * 24?`, memory check) across several random personas against `BASE_URL` and score the obvious tells: length, assistant phrases, model confessions, code leaks, emoji, question-back rate, within-round and cross-round repeats, and identity-deflection repetition. Each request has a 30s abort so a stalled call fails fast |
| `pnpm assets` | Regenerate `apple-icon.png` and `og.png` from a running server |
| `pnpm db:migrate` / `pnpm db:retention` | Postgres schema / retention job (optional) |

Browser suite usage:

```bash
# standard Next production server
pnpm build
pnpm start &                                   # or `next start -p 3001`
BASE_URL=http://localhost:3001 pnpm test:e2e

# Workers runtime (must be built + running via wrangler dev, e.g. on :3001)
BASE_URL=http://localhost:3001 pnpm test:e2e

# deployed site
BASE_URL=https://isithumanorai.pages.dev pnpm test:e2e
```

Useful env flags: `ONLY=desktop,mobile,dark` runs selected sections; `OUT_DIR=…` redirects
screenshots; `HARNESS_DEBUG=1` prints browser console/network errors as they happen.

---

## Tests & verification

### Unit tests — 148 passing

```
packages/shared      8 tests    scoring, streak multiplier, Elo zero-sum, difficulty, round constants
packages/bot-engine 66 tests    grounded persona templates + distinct voice quirks, no forced slang,
                                humanizer tone mirroring/leak guards, latency, adversarial, engine,
                                persona-aware fallback & pacing, DeepSeek + OpenAI-compatible +
                                Workers AI providers, 8-message history window, 60-token cap,
                                LLM opener, conversation-memory serialization, compact prompt
apps/web            74 tests    safety filter, geo headers + secure-request detection, share text,
                                store/analytics incl. paid-AI daily cap, human queue (incl. late
                                pairing window), human match helpers, castVote, match codec
                                serialization, viral share links & copy, provider choice incl.
                                DeepSeek → Workers AI fallback chain, admin token gating
```

`apps/web` tests use Vitest with the `@` alias pointed at `apps/web/` and avoid server-only
modules (`next/headers`) so they run without a Next.js runtime.

### Browser verification — 131/131 checks

[`scripts/shots.mjs`](scripts/shots.mjs) drives the real runtime over HTTP in headless Google
Chrome — nothing is mocked. The suite passed **131/131 checks** against the standalone live
site **https://isithumanorai.pages.dev** on **2026-12-25** in **217.7s** (Workers Paid, real
`GAME_WORLD` Durable Object and Workers AI), and **131/131** against the local Workers runtime
earlier (191.5s). The latest live run is written to
[`docs/verification-report.json`](docs/verification-report.json) (base =
`https://isithumanorai.pages.dev`; the 9 console/network entries are the expected negative-test
4xx responses). Canonical/OG/share URLs all use the Pages address.

What it covers:

- **Static pages**: landing headline, OG/Twitter metadata, skip link, keyboard focus order,
  interactive example chat, terms, 404, `/admin/analytics` → `/insights` redirect, fresh-store
  empty leaderboard.
- **Desktop journey**: start → matchmaking → chat → guess → reveal (correct and incorrect),
  confident slider, **no quick-chat suggestion chips in the composer**, state endpoint
  confidentiality, share-card downloads and filenames, clipboard copy, X intent, reveal survival
  across refresh, conversation resume across refresh, replay.
- **Mobile journey**: one-screen chat without page overflow, 44 px send target, composer visible
  at keyboard-sized viewport (520 px tall), guess, reveal, replay.
- **Leaderboard & insights after real rounds**: real ranked sessions, tab switching, pluralised
  sample sizes and round counts.
- **Responsive matrix**: `/`, `/leaderboard`, `/insights`, `/terms`, `/play` at 320, 375, 390, 430,
  768, 1024, 1440, and 1920 px wide — no horizontal overflow — plus a 844×390 landscape chat.
- **Dark theme & reduced motion**: dark game flow, reveal choreography skipped under
  `prefers-reduced-motion`, the animated theme switch (`role="switch"`, `aria-checked` flips,
  knob slides across the track, label updates, choice persists across reload and prevents a
  flash), 18+ age gate.
- **API contract**: no persona/difficulty leak in start, message, or state responses; the round is
  exactly 60 000 ms; validation errors for empty/malformed messages, bad guesses, double votes,
  post-vote messages; idempotent `clientId`; server-side scoring; cross-session isolation; report
  endpoint.
- **Viral share loop**: three real rounds (wrong and right guesses) produce a reveal panel whose
  live preview and clipboard copy carry the hook, partner quote and a `/r?...` link; the X intent
  sends `text` and `url` separately so the card unfurls; the copied link opens a `/r` page telling
  the same story (title, quote, stats, `CALLED IT` / `GOT FOOLED`), with a summary-large-image
  Twitter card whose `og:image` points at `/api/og?...`; `/api/og` returns real PNGs for both
  outcomes and the generic card; the `/r` CTA opens the challenge-flavored play screen and starts
  a round; `/r` is verified on mobile and in dark mode without overflow; malformed or empty share
  links return 200 with a generic challenge and card metadata; the downloaded square and wide PNG
  cards render the new share fields.
- **Human vs. human**: two separate browser contexts press *Play* together and are paired into
  the same live match in under a second; both see a 60-second timer, no scripted opening line,
  and a confidential state response; messages cross in both directions on the right side; the
  typing indicator shows; one player refreshes and resumes the same chat with its log; both end
  the chat and correctly reveal `partner: human` / "A real person."

The console/network entries in the report are the expected 4xx responses from the negative API
tests and the deliberate 404-page visit — not failures.

**Not measured in this pass:** Lighthouse scores, real-device Safari/iOS/Android testing,
Firefox/WebKit, and sustained load/free-plan CPU limits. See
[`docs/deployment.md`](docs/deployment.md) for the live verification summary.

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["Next.js client<br/>landing · play · reveal · /r result · leaderboard · insights"]
  end

  subgraph Web["Cloudflare Worker — apps/web via OpenNext"]
    API["Route handlers<br/>/api/game/* · /api/match/queue · /api/leaderboard · /api/report · /api/analytics"]
    OG["Dynamic OG cards<br/>/api/og → 1200×630 PNG via ASSETS fonts"]
    ENGINE["Bot engine<br/>persona · prompt · humanizer · latency · memory"]
    STORE["StoreClient<br/>per-request Durable Object stub"]
    DO[("GameWorld Durable Object<br/>SQLite-backed · sessions · matches · queue · votes · Elo · analytics")]
    AI["Workers AI binding<br/>env.AI · Llama 3.1 8B instruct"]
    ASSETS["ASSETS binding<br/>static files · /fonts"]
  end

  subgraph Providers["LLM providers (server only)"]
    EXT["DeepSeek / OpenAI / OpenRouter /<br/>Groq / OpenAI-compatible / Ollama"]
    CN["Persona-aware scripted fallback"]
  end

  WS["apps/ws — optional WebSocket relay scaffold (not used)"]

  UI -->|"HTTP (same origin) + polling"| API
  API --> ENGINE
  ENGINE --> AI
  ENGINE -.-> EXT
  ENGINE -.-> CN
  API --> STORE
  STORE -->|"RPC (idFromName 'global')"| DO
  UI -.->|"metadata + card image"| OG
  OG -->|"TTF fonts"| ASSETS
  UI -.-x|"not connected"| WS
```

On plain Node (or `next dev`) there is no Worker, Durable Object, or `AI` binding: `getStore()`
uses an in-process `MemoryStore` and the engine selects a provider from environment variables
(or the scripted fallback). The game rules in `apps/web/lib/store.ts` are identical in both.

### Request flow

1. `POST /api/match/queue` → rate-limit check, leaves any queue/active match for this session,
   joins the human queue in `GameWorld`. If another human is waiting, pairs both immediately and
   returns the match (`status: "matched"`, `opening: []`, 60-second timestamps); otherwise
   returns a ticket and `waitMs: 4000`. `GET /api/match/queue?ticket=…` polls for a pairing;
   after 4 seconds the client falls back to `POST /api/game/start`.
2. `POST /api/game/start` → rate-limit check, picks an adaptive difficulty (new players → hard),
   creates a seeded persona and a 60-second match in the Durable Object, generates a scripted
   opening line, stores it in the match, and returns the match id, timestamps, rating, streak,
   and opening messages. No persona details are returned.
3. `POST /api/game/[id]/message` → ownership check, timeout check, `clientId` idempotency (AI
   turn cache or duplicate human message), safety filter, link stripping. **Human match:**
   publishes the message to the shared log in the DO (delivered to the other player by their
   600 ms state poll). **Bot match:** token budget, Workers AI completion (or external provider)
   with persona prompt + memory, humanizer, duplicate guard, latency plan with model time
   compensated. Returns `{ messages, timeLeftMs }`; the replay cache, updated memory, and
   adversarial categories are persisted via `updateMatchProgress`.
4. `POST /api/game/[id]/typing` → signals "still typing" to the other human through the DO
   (3.2 s TTL, rate-limited).
5. `POST /api/game/[id]/vote` → validates guess/confidence, then calls `store.castVote` in the
   Durable Object as one atomic step: computes correctness, points, streak, tells, and accuracy.
   Bot matches: Elo vs. the persona profile. Human matches: Elo is zero-sum against the other
   player's session, and each player gets their own reveal. Persists sessions, match, vote log
   and event, and returns the full `RevealPayload`.
6. `GET /api/game/[id]/state` → lets a reload resume an in-progress round (or a live human chat,
   including partner typing state) or re-render a reveal without leaking hidden information;
   messages are mapped into the viewer's own perspective.
7. `GET /api/leaderboard?scope=global|weekly|country` → ranked anonymous entries plus the
   caller's own row.
8. `GET /api/analytics` → aggregate insights from the DO. **Closed by default:** returns 404
   unless `ADMIN_TOKEN` is configured on the Worker, then requires `?token=`, `x-admin-token`,
   or `Authorization: Bearer` (constant-time compared).
9. `GET /r?t=…&g=…&c=…&p=…&s=…&d=…&a=…&pl=…&yl=…` → stateless shared-result page. The query is
   decoded and clamped by `lib/viral.ts`; the page returns `generateMetadata` with
   `summary_large_image` pointing at `/api/og?...` and renders a generic challenge if the params
   are invalid. `GET /api/og` loads the bundled TTFs through `ASSETS` and renders the 1200×630
   PNG with `ImageResponse` (cached `s-maxage=86400`, redirects to `/og.png` on failure).

### Bot engine highlights

`@hoa/bot-engine` is provider-agnostic and runs only on the server:

- **Persona generator** (`src/persona.ts`): samples one of 12 grounded regular-person templates
  (situation + compatible job/age/mood: tired college student, bored office worker, casual gamer
  on a break, night-owl commuter, waiting in line, …) per round, then layers on country/region/
  city, hobbies, an archetype (including dull `low-effort` and `guarded` people), texting style,
  WPM, typo rate, and 3–5 consistent facts. Same seed ⇒ same persona. `style.slang` is always
  empty; no forced slang is injected. Medium tier dampening is 0.8 for typos and 0.9 for emoji
  (hard keeps the persona rate).
- **Prompt** (`src/prompt.ts`): compact (~300 words) persona + facts + situation + strict texting
  rules (short, answer the actual question, answer "where u from" with the region/city plus
  sometimes "wbu", mirror the player's casing/punctuation/energy/length, no assistant-speak),
  7 persona-specific few-shot examples, plus in-character guidance when a player probes for AI.
  The opener is also LLM-generated when a real provider is configured (20-token cap, subtle
  seeded fallback).
- **Reply shaping** (`src/replyStyle.ts`): `incomingTone` reads casing/punctuation/energy for
  mirroring; incoming messages get a word budget (5 words for "hii" / "wsp", 6 for ≤ 3 words, up
  to 18 for long messages), the humanizer enforces it, and a model's trailing counter-question
  is trimmed when the partner already asked something — so the AI can't write paragraphs at a
  one-word message or ask twice in a row.
- **Conversation memory** (`src/memory.ts`): stores the full transcript, but each model request
  sends only the last 8 messages as a compact sliding window (no duplicated summary in the
  system prompt). `serialize()` / `fromSerialized()` let the memory cross Durable Object RPC and
  storage boundaries.
- **Humanizer** (`src/humanizer.ts`): strips markdown/lists/code, caps words, mirrors the
  player's casing/punctuation (or falls back to persona style), injects typos/corrections, only
  ever the crying emoji 😭 at the persona's rate (every other emoji is stripped), and splits
  double-texts. AI/assistant phrases ("How can I help", "Happy to help", "Great question", "Hope
  this helps") are replaced with an in-character fallback. Slang is never injected.
- **Latency** (`src/latency.ts`): reading + thinking + chars/WPM with jitter, typing start/stop
  segments, pauses, retyping, and rare distractions. Model call time is subtracted from the
  client's typing plan (with a 0.55–1.6s length-scaled minimum pause after the API returns) so
  slow models still feel natural and replies never pop in instantly.
- **Persona-aware fallback** (`src/fallback.ts`): when no model is configured, the model fails,
  or it repeats itself, replies still use the persona's region, job, name, pets, food, hobbies,
  and opinions — with the same tiny-text pacing ("hii" → "hey", "wsp" → "nm u?", "where u from" →
  "texas wbu" / "newcastle"), rare non-consecutive questions, history-aware "wbu" answers and no
  verbatim repeats.
- **Adversarial handling** (`src/adversarial.ts`): detects instruction injection, identity
  probes, math, code, spam, and non-English; responds in character, never confesses, and records
  only the category for insights.
- **Difficulty** (`src/difficulty.ts`): fewer than 3 games → `hard`; accuracy ≥ 68% → `hard`;
  accuracy ≤ 40% → `easy`; otherwise `medium`. New players start on hard, so the AI is not an
  easy tell out of the gate.
- **Providers** (`src/providers/`): `LlmProvider` interface with **DeepSeek Chat API**
  (preferred when `DEEPSEEK_API_KEY` is set; default `deepseek-chat`, `max_tokens` 60, abortable
  timeout), Cloudflare Workers AI (`WorkersAIProvider` over the `AI` binding, fallback when no
  DeepSeek key), a generic OpenAI-compatible client (OpenAI, OpenRouter, Groq, Together, LM
  Studio…), Ollama, deterministic canned, request caching, and timeout fallback. A missing key or
  failed call never breaks a round. See [`docs/bot-engine.md`](docs/bot-engine.md).

### Scoring

```
confidence c ∈ [0.5, 1.0]          # slider 50–100
streak multiplier m = 1 + 0.1 × min(streak, 5)

correct: +100 × c × m
wrong:    −50 × c × m

Elo (player vs persona profile):
expected = 1 / (1 + 10^((opponent − player) / 400))
delta    = round(32 × (actual − expected))
```

---

## Deployment

**Live:** https://isithumanorai.pages.dev

- **Primary URL:** `https://isithumanorai.pages.dev` — a Cloudflare Pages project with a tiny
  `_worker.js` proxy Function that forwards every request to the Worker (so the game has a
  clean `pages.dev` link for X without rewriting it for Pages). The Worker is built with
  `NEXT_PUBLIC_APP_URL=https://isithumanorai.pages.dev`, so canonical/OG/share links all use
  that address.
- **Worker URL:** `https://human-or-ai.humanorai.workers.dev` — the Worker
  (`human-or-ai`) itself, built with `@opennextjs/cloudflare` and a custom entry
  (`apps/web/worker.ts` + `wrangler.jsonc`). No custom domain is attached; the deployment is
  self-contained.
- **Why not `humanorai.pages.dev`?** That exact Pages subdomain is already taken by another
  Cloudflare account, so the Pages project name `humanorai` gets a random suffix. Project
  `isithumanorai` was free and gets `isithumanorai.pages.dev`.
- **Why not `humanorai.workers.dev`?** Workers URLs always have three labels:
  `<worker>.<account-subdomain>.workers.dev`. The two-label host isn't assignable.
- **Shared state:** a single SQLite-backed `GameWorld` Durable Object (binding `GAME_WORLD`,
  migration `v1`) owns sessions, matches, the human queue, votes, ratings, reports, and
  analytics. Route handlers get a fresh stub per request; state survives eviction and redeploys.
- **Real AI:** DeepSeek (`deepseek-chat`) is preferred when `DEEPSEEK_API_KEY` is set as a
  Worker secret, with an automatic **fallback to Workers AI** (then the scripted reply) if a
  DeepSeek call fails; otherwise the `AI` binding powers `WorkersAIProvider` as a no-key
  fallback. Live is on DeepSeek. Both use the same compact prompt, 8-message window, 60-token
  cap, dynamic opener, humanizer, and scripted fallback. To change keys:
  `cd apps/web && npx wrangler login`, `npx wrangler secret put DEEPSEEK_API_KEY`, then
  `OPEN_NEXT_DEPLOY=true npx wrangler deploy`.
- **Workers Paid:** the account is on **Workers Paid** ($5/month), which gives 30 seconds of
  CPU per request (vs 10 ms on Workers Free) and 10M requests/month included. Workers AI still
  has a free daily neuron allowance; check Cloudflare limits before sharing widely.
- **Node host:** any long-lived Node server still works with `pnpm build && pnpm start`, but uses
  the in-process store (state resets on restart, single instance only) and needs an external
  LLM key or the scripted fallback.

Full commands, bindings, storage layout, rollback, and the pre-launch checklist are in
[`docs/deployment.md`](docs/deployment.md).

---

## Known limitations

- **Rate limits and token budgets are still per-isolate.** `apps/web/lib/limits.ts` keeps its
  buckets in module memory, so limits are approximate and reset on cold starts on Workers. The
  **paid-AI daily call cap is global and durable** (stored in `GameWorld`), so the spend limit
  holds even across isolates and redeploys. Game state itself is durable in the Durable Object.
- **One global Durable Object.** All game mutations serialize through `GameWorld`; this is
  simple and consistent but a throughput ceiling for a large launch.
- **Human chat delivery is by 600 ms polling** of the state endpoint (with typing indicators),
  not a push socket. The `apps/ws` relay remains an unused scaffold.
- **Local Node/`next dev` still uses an in-process store.** Restarting clears sessions, matches,
  votes, and the human queue there; cross-instance sharing requires the Workers runtime.
- **Retention is not fully automated.** The Terms say chat logs are kept at most 30 days; on
  Workers, matches are capped at 300 (oldest evicted and deleted from DO storage) and votes at
  5,000, but no scheduled 30-day deletion job runs yet. Add a DO alarm/cron cleanup before a
  full public launch.
- **DeepSeek not enabled yet.** Live uses Workers AI. Add a dedicated key with
  `npx wrangler secret put DEEPSEEK_API_KEY` (from `apps/web`) to switch to `deepseek-chat`.
- **Moderation is minimal.** A short word blocklist, link stripping, reporting, and rate limits.
  A public launch should add a real moderation service and human review of reports. This matters
  more now that two real people can talk to each other.
- **Workers Paid is required.** The account is on Workers Paid ($5/month, 30 s CPU/request).
  Workers Free allows only 10 ms CPU, which is not enough for Next.js SSR, `/api/og` and
  Durable Object work — downgrading would bring back `503 error code: 1102`. With Workers Paid
  the full 131-check live suite passes (217.7s, 2026-12-25).
- **Performance/accessibility scores not measured.** The design targets WCAG 2.2 AA contrast,
  focus, reduced motion, and keyboard access, and was checked visually and via the Playwright
  suite, but no automated Lighthouse or axe run was recorded.
- **Chrome-only browser verification.** No Firefox/WebKit run and no physical iOS/Android device
  testing.
- **Quick mode** (choose-a-reply) exists only as a schema/protocol placeholder.
- **No accounts.** Anonymous cookie sessions only; clearing cookies loses your handle/rating.

---

## Roadmap

- [x] Durable store adapter for sessions, matches, leaderboards, the human queue, and votes
      (Cloudflare Durable Object `GameWorld` on Workers).
- [x] Real human-vs-human matchmaking in the web app with a 4-second bot fallback.
- [x] Cloudflare Workers deployment config (`@opennextjs/cloudflare`, `worker.ts`, `wrangler.jsonc`),
      Workers AI provider, and live deploy on the owner's account.
- [x] Standalone own-account deploy on `https://isithumanorai.pages.dev` (Pages front door)
      and `https://human-or-ai.humanorai.workers.dev`; no custom domain attached.
- [ ] Move rate limits and daily token budgets into shared storage (DO/Redis).
- [ ] Scheduled 30-day log retention cleanup and report review workflow.
- [ ] Push transport (WebSocket relay or SSE) and region/language matching for human pairs.
- [ ] Light moderation integration and LLM error monitoring/alerting.
- [ ] Lighthouse/axe checks, real-device pass, Firefox/WebKit pass, and a load test.
- [ ] Quick mode (pick-a-reply) as a faster secondary mode.
- [x] Shareable result links (`/r?…`, stateless), dynamic OG cards (`/api/og`), transcript-backed
      X copy, and a challenge-flavored entry (`/play?ref=share`).
- [ ] Friend rematch: both players opt in after a human-vs-human reveal and get re-paired.
- [ ] Live social proof on the landing page (rounds played, fooled rate) from a stats endpoint.
- [ ] Hardening: CSP/security headers, automated accessibility checks in CI.

See [`docs/phases.md`](docs/phases.md) for detail.

---

## Documentation

- [`docs/bot-engine.md`](docs/bot-engine.md) — persona system, prompt rules, humanizer, latency,
  adversarial handling, providers (including Workers AI), memory serialization.
- [`docs/deployment.md`](docs/deployment.md) — Cloudflare Workers, Durable Object, Workers AI,
  temporary preview account, own-account deploy, pre-launch checklist.
- [`docs/phases.md`](docs/phases.md) — what is done, scaffolded, and planned.
- [`docs/verification-report.json`](docs/verification-report.json) — browser verification
  output for the 130-check live run before the quick-chat removal (expected 4xx diagnostics).

---

<div align="center">
  <sub>Built for the curious. Some strangers are AI. That's the game. 18+.</sub>
</div>
