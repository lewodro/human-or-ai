<div align="center">
  <img src="apps/web/public/og.png" alt="Human or AI — Can you tell who's real?" width="820" />

  <h1>Human or AI</h1>

  <p><strong>90 seconds. One anonymous stranger. One question: human, or AI?</strong></p>

  <p>
    <img alt="Next.js 15.5" src="https://img.shields.io/badge/Next.js-15.5-242420?style=flat-square&logo=nextdotjs&logoColor=white" />
    <img alt="React 19" src="https://img.shields.io/badge/React-19-242420?style=flat-square&logo=react&logoColor=61DAFB" />
    <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-242420?style=flat-square&logo=tailwindcss&logoColor=38BDF8" />
    <img alt="TypeScript 5.9" src="https://img.shields.io/badge/TypeScript-5.9-242420?style=flat-square&logo=typescript&logoColor=3178C6" />
    <img alt="Tests: 64 passing" src="https://img.shields.io/badge/tests-64_passing-D9EF9C?style=flat-square&labelColor=242420" />
    <img alt="Status: pre-launch" src="https://img.shields.io/badge/status-pre--launch-B9B4F5?style=flat-square&labelColor=242420" />
  </p>
</div>

---

**Human or AI** is a browser party game for the AI era. You get matched into a private chat
with an anonymous stranger for 90 seconds. Talk about anything — then bet on whether you were
talking to a person or a machine, and how sure you are. The reveal shows what actually happened,
which tells gave it away (or didn't), and how your instincts move your rating.

No account. No download. Free to play. 18+.

> **Status: pre-launch release candidate.** The single-player experience (you vs. an AI persona
> controlled by the bot engine) is complete and verified against a production build. The launch
> target is **https://humanorai.pages.dev**, but nothing has been deployed there yet and no
> Cloudflare adapter is checked in — see [Deployment](#deployment). Human matchmaking is scaffolded
> in `apps/ws` and not yet wired to the web client.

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

More captures live in [`docs/screenshots/`](docs/screenshots) — 42 images covering the full journey
on desktop, mobile, landscape, 320–1920 px widths, dark theme, empty states, and error pages.

---

## How a round works

1. **Meet a stranger.** Press *Play*. You enter a 90-second chat with an anonymous partner. No
   profile, no name, no photo.
2. **Talk.** Send messages from the composer, tap a starter, or just watch. Your partner types,
   pauses, makes typos, and occasionally double-texts.
3. **Decide.** When the timer ends — or you end the chat early — choose **Human** or **AI** and set
   your confidence from 50% to 100%.
4. **Reveal.** A short choreographed reveal tells you the truth, the score, the persona behind the
   screen, and which tells were present. Then share the result or play again.

Every round is scored and rated server-side, and your result can be shared as text, to X, or as a
ready-to-post PNG card.

---

## What's inside

### The game
- **Full journey**: landing → matchmaking → 90-second chat → decision → reveal → share → replay.
- **Bot mode** with seeded personas, consistent life facts, memory, and three difficulty tiers
  that adapt to your recent accuracy.
- **Humanizer**: caps length, strips markdown, applies personas' casing/punctuation habits, slang,
  typos, occasional `*corrections`, emoji, and double-texts.
- **Typing latency**: reading time, thinking time, WPM, pauses, deleted/retyped messages, and rare
  distractions — no instant walls of text.
- **In-character resilience**: prompt injection, identity probes, coding/math requests, and spam
  get answered in character without breaking the illusion.
- **Server-authoritative timing and scoring.** The browser never sees the partner's identity,
  persona, difficulty, or provider before the vote.

### Fair play
- Confidence-weighted scoring: correct guesses earn `+100 × c × m`, wrong guesses lose
  `−50 × c × m`, where `c` is confidence (0.5–1.0) and `m = 1 + 0.1 × min(streak, 5)`.
- Elo (K = 32) against a persona profile (`archetype:difficulty`), so hard-to-read personas rise as
  they fool people.
- Idempotent message sends (`clientId`), reload-safe rounds via a server state endpoint, one active
  match per session, fixed-window rate limits, daily token budgets, and shadow-banning for repeated
  sub-1.5-second high-confidence votes.

### Sharing & social
- Browser-generated **1080×1080 square** and **1200×630 wide** PNG share cards with the brand
  wordmark and character art.
- Copy result text, copy link, native share sheet where supported, and a prefilled X/Twitter intent.
- Share and metadata URLs default to `https://humanorai.pages.dev` when no app URL is configured.

### Rankings & stats
- **Leaderboard** with All time, This week, and My country tabs, anonymous handles, and honest
  empty states (no seeded players in production).
- **Insights** page: rounds counted, overall accuracy, average decision time, accuracy by
  difficulty, persona fooled-rates, tell correlations, and adversarial probes tried — with explicit
  "correlation, not proof" framing and a reminder that sample sizes are small.

### Craft & accessibility
- **"Playful intelligence" design system**: warm paper, ink, peach for human, lavender for AI, lime
  for success, coral for error — with a full optional dark theme and no flash on load.
- **Typography**: Space Grotesk Variable for display, DM Sans Variable for body, both self-hosted
  through `@fontsource-variable`.
- Original wordmark `humanorai.` with a split-circle `o`, plus two original SVG characters used
  across the hero, favicon, matchmaking, chat, reveal, and share cards.
- `prefers-reduced-motion` support (reveal choreography is skipped, decorative loops stop), skip
  link, visible focus rings, semantic headings, ARIA radio semantics for the guess cards, and
  44 px touch targets on mobile.
- 18+ age gate with remembered consent and plain-language [Terms & safety](apps/web/app/terms/page.tsx).

### Safety & privacy
- No accounts: an anonymous signed-cookie session holds your handle, rating, and country.
- Profanity filter, link stripping, 280-character cap, report reasons, rate-limited endpoints.
- Pre-vote state endpoint returns messages and timing only — never persona, difficulty, or truth.
- API responses for messages expose only `{ text, latency }`; the reveal is computed server-side.
- Terms state plainly that partners may be AI, that logs are retained for at most 30 days in the
  production design, and that this is a pre-release beta.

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

---

## Repository layout

```
human-or-ai/
├── apps/
│   ├── web/                      # Next.js 15 app (the game)
│   │   ├── app/
│   │   │   ├── page.tsx          # landing
│   │   │   ├── play/             # game screen
│   │   │   ├── leaderboard/      # rankings
│   │   │   ├── insights/         # aggregate stats
│   │   │   ├── terms/            # terms & safety
│   │   │   ├── manifest.ts, robots.ts, sitemap.ts
│   │   │   └── api/              # game, state, leaderboard, analytics, report
│   │   ├── components/
│   │   │   ├── brand/            # Logo, Characters, HeroScene
│   │   │   ├── game/             # chat, guess, reveal, share cards, errors
│   │   │   ├── site/             # header, footer
│   │   │   ├── ui/               # Button, SpeechBubble, States
│   │   │   └── ThemeProvider, AgeGate, ExampleChat, LeaderboardTabs
│   │   ├── lib/                  # game state machine, store, engine, safety, share
│   │   └── tests/                # 32 Vitest tests for web-layer logic
│   └── ws/                       # WebSocket relay for future human-vs-human (not wired)
├── packages/
│   ├── shared/                   # types, scoring, Elo, WS protocol
│   ├── bot-engine/               # persona, prompt, humanizer, latency, providers
│   └── db/                       # Postgres schema + Redis helpers (scaffolded, optional)
├── docs/
│   ├── bot-engine.md             # how the AI personas are built
│   ├── deployment.md             # launch and Cloudflare notes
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

That's it. With no API key the bot engine falls back to a deterministic canned provider, so
every round works offline. To play against a real LLM, set `DEEPSEEK_API_KEY` in
`apps/web/.env.local` (or point `LLM_PROVIDER=ollama` at a local model).

Production build:

```bash
pnpm build
pnpm start        # next start on :3000
```

> Do not run `next dev` and `next start` against the same working copy at the same time — both
> write to `apps/web/.next`, and the dev server will invalidate the production chunks.

Optional Postgres/Redis (scaffolded, not required by the in-memory game server):

```bash
docker compose up -d postgres redis
pnpm db:migrate
```

---

## Environment variables

Copy `.env.example` to `apps/web/.env.local` for local development. Server-only secrets are never
imported into client components.

| Variable | Default | Used by | Purpose |
| --- | --- | --- | --- |
| `LLM_PROVIDER` | `deepseek` if `DEEPSEEK_API_KEY` is set, else `canned` | web | `deepseek` \| `ollama` \| `canned` |
| `DEEPSEEK_API_KEY` | — | web (server) | DeepSeek key; absent means canned replies |
| `DEEPSEEK_BASE_URL` | `https://api.deepseek.com` | web | OpenAI-compatible endpoint |
| `DEEPSEEK_MODEL` | `deepseek-chat` | web | Model id |
| `OLLAMA_BASE_URL` / `OLLAMA_MODEL` | `http://localhost:11434` / `llama3.1` | web | Local model provider |
| `LLM_TIMEOUT_MS` / `LLM_MAX_TOKENS` | `8000` / `140` | web | Per-reply guardrails |
| `DAILY_TOKEN_BUDGET` | `2000000` | web | Global daily token cap |
| `DAILY_TOKEN_BUDGET_PER_IP` | `200000` | web | Per-IP daily token cap |
| `NEXT_PUBLIC_APP_URL` | `https://humanorai.pages.dev` (code default; `.env.example` sets `http://localhost:3000`) | web | Canonical origin for metadata, sitemap, share links |
| `ADMIN_TOKEN` | — | web | If set, gates `GET /api/analytics?token=…` |
| `SEED_DEMO` | `false` in production unless set | web | When `true` (or non-production unset), seeds demo leaderboard rows. `.env.example` copies `true` for local dev — set it to `false` in production |
| `NEXT_PUBLIC_WS_URL` / `WS_PORT` | `ws://localhost:8787` / `8787` | ws | Future relay; unused by the web client |
| `DATABASE_URL` / `REDIS_URL` | local compose values | db scripts | Reserved; not wired into the web routes |

> **Production note:** `SEED_DEMO` defaults to on when `NODE_ENV` is not `production` and off in
> production — **unless** `SEED_DEMO=true` is explicitly set. Because `.env.example` ships with
> `SEED_DEMO=true` for local convenience, always set `SEED_DEMO=false` in production so demo
> handles (`late-moth-204`, …) never appear on a real leaderboard.

---

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Start the Next.js dev server on `:3000` |
| `pnpm build` | Production build of `apps/web` |
| `pnpm start` | Serve the production build |
| `pnpm dev:ws` | Optional WebSocket relay on `:8787` (scaffold) |
| `pnpm test` | Run all workspace unit tests (Vitest) |
| `pnpm typecheck` | Type-check all workspaces |
| `pnpm test:e2e` | Playwright verification + screenshot suite against `BASE_URL` (default `http://localhost:3000`) |
| `pnpm assets` | Regenerate `apple-icon.png` and `og.png` from a running server |
| `pnpm db:migrate` / `pnpm db:retention` | Postgres schema / retention job (optional) |

Run the browser suite against a production server:

```bash
pnpm build
pnpm start &                                   # or `next start -p 3001`
BASE_URL=http://localhost:3001 pnpm test:e2e
```

Useful env flags: `ONLY=desktop,mobile,dark` runs selected sections; `OUT_DIR=…` redirects
screenshots; `HARNESS_DEBUG=1` prints browser console/network errors as they happen.

---

## Tests & verification

### Unit tests — 64 passing

```
packages/shared      7 tests    scoring, streak multiplier, Elo zero-sum, difficulty
packages/bot-engine 25 tests    persona determinism, humanizer, latency, adversarial, engine
apps/web            32 tests    safety filter, geo headers, share text, store/analytics
```

`apps/web` tests use Vitest with the `@` alias pointed at `apps/web/` and avoid server-only
modules (`next/headers`) so they run without a Next.js runtime.

### Browser verification — 96/96 checks

[`scripts/shots.mjs`](scripts/shots.mjs) drives the real production build over HTTP in headless
Google Chrome — nothing is mocked. The last run (2026-12-17, against `next start` on port 3001)
passed **96/96 checks in 133s** and wrote [`docs/verification-report.json`](docs/verification-report.json).

What it covers:

- **Static pages**: landing headline, OG/Twitter metadata, skip link, keyboard focus order,
  interactive example chat, terms, 404, `/admin/analytics` → `/insights` redirect, fresh-store
  empty leaderboard.
- **Desktop journey**: start → matchmaking → chat → guess → reveal (correct and incorrect),
  confident slider, state endpoint confidentiality, share-card downloads and filenames, clipboard
  copy, X intent, reveal survival across refresh, conversation resume across refresh, replay.
- **Mobile journey**: one-screen chat without page overflow, 44 px send target, composer visible
  at keyboard-sized viewport (520 px tall), guess, reveal, replay.
- **Leaderboard & insights after real rounds**: real ranked sessions, tab switching, pluralised
  sample sizes and round counts.
- **Responsive matrix**: `/`, `/leaderboard`, `/insights`, `/terms`, `/play` at 320, 375, 390, 430,
  768, 1024, 1440, and 1920 px wide — no horizontal overflow — plus a 844×390 landscape chat.
- **Dark theme & reduced motion**: dark game flow, reveal choreography skipped under
  `prefers-reduced-motion`, theme toggle persistence, 18+ age gate.
- **API contract**: no persona/difficulty leak in start, message, or state responses; validation
  errors for empty/malformed messages, bad guesses, double votes, post-vote messages; idempotent
  `clientId`; server-side scoring; cross-session isolation; report endpoint.

The 9 console/network entries in the report are the expected 4xx responses from those negative
API tests and the deliberate 404-page visit — not failures.

**Not measured in this pass:** Lighthouse scores, real-device Safari/iOS/Android testing, and
tests against a deployed origin. The browser checks use Chrome device emulation.

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["Next.js client<br/>landing · play · reveal · leaderboard · insights"]
  end

  subgraph Web["apps/web — Next.js App Router"]
    API["Route handlers<br/>/api/game/* · /api/leaderboard · /api/report · /api/analytics"]
    ENGINE["Bot engine<br/>persona · prompt · humanizer · latency · memory"]
    STORE[("Match store<br/>in-memory today")]
  end

  subgraph Providers["LLM provider interface — server only"]
    DS["DeepSeek"]
    OL["Ollama"]
    CN["Canned fallback"]
  end

  subgraph Future["apps/ws — scaffolded, not wired"]
    WS["WebSocket matchmaking relay<br/>queue · relay · timers · votes"]
  end

  UI -->|"HTTP (same origin)"| API
  UI -.-x|"not connected yet"| WS
  API --> ENGINE
  ENGINE --> DS & OL & CN
  API --> STORE
```

### Request flow

1. `POST /api/game/start` → rate-limit check, picks an adaptive difficulty, creates a seeded
   persona and a 90-second match, generates a scripted opening line, and returns the match id,
   timestamps, rating, streak, and opening messages. No persona details are returned.
2. `POST /api/game/[id]/message` → ownership check, timeout check, `clientId` idempotency cache,
   safety filter, link stripping, token budget, LLM completion, humanizer and latency plan.
   Returns `{ messages: [{ text, latency }], timeLeftMs }`.
3. `POST /api/game/[id]/vote` → validates guess/confidence, computes correctness, points, Elo
   delta, streak, tells, and accuracy; stores the reveal; returns the full `RevealPayload` and
   updates the leaderboard/insights aggregates.
4. `GET /api/game/[id]/state` → lets a reload resume an in-progress round or re-render a reveal
   without leaking hidden information.
5. `GET /api/leaderboard?scope=global|weekly|country` → ranked anonymous entries plus the
   caller's own row.
6. `GET /api/analytics` → aggregate insights (optionally gated by `ADMIN_TOKEN`).

### Bot engine highlights

`@hoa/bot-engine` is provider-agnostic and runs only on the server:

- **Persona generator** (`src/persona.ts`): archetype (including dull `low-effort` and `guarded`
  people), age, country, job, hobbies, mood, texting style, WPM, typo rate, slang, and 3–5
  consistent facts. Same seed ⇒ same persona.
- **Prompt** (`src/prompt.ts`): persona + facts + memory + strict texting rules, plus in-character
  guidance when a player probes for AI.
- **Humanizer** (`src/humanizer.ts`): strips markdown/lists/code, caps words, applies style and
  slang, injects typos/corrections, emoji at the persona's rate, and splits double-texts. Any AI
  self-reference is replaced with an in-character fallback.
- **Latency** (`src/latency.ts`): reading + thinking + chars/WPM with jitter, typing start/stop
  segments, pauses, retyping, and rare distractions. Easy personas are quick and smooth; hard
  ones pause, distract, and retype.
- **Memory** (`src/memory.ts`): facts and conversation history are replayed into each prompt so
  the persona stays consistent.
- **Adversarial handling** (`src/adversarial.ts`): detects instruction injection, identity
  probes, math, code, spam, and non-English; responds in character, never confesses, and records
  only the category for insights.
- **Difficulty** (`src/difficulty.ts`): `easy` for struggling players, `hard` for sustained
  accuracy, `medium` by default, aiming for a 55–65% crowd accuracy band.
- **Providers** (`src/providers/`): `LlmProvider` interface with DeepSeek, Ollama, deterministic
  canned fallback, request caching, and timeout fallback. See [`docs/bot-engine.md`](docs/bot-engine.md).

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

**Target URL:** https://humanorai.pages.dev — **not yet deployed.**

The app is a standard Next.js server build (`pnpm build` → `pnpm start`) and was verified that way.
Full launch notes, Cloudflare options, and a pre-launch checklist are in
[`docs/deployment.md`](docs/deployment.md). The short version:

- **Node host today:** deploy the Next.js build with `DEEPSEEK_API_KEY` and
  `NEXT_PUBLIC_APP_URL` set. Run a single instance until the store is durable — the current
  in-memory store resets on restart and is not shared across instances.
- **Cloudflare Pages/Workers:** the repo has **no** Cloudflare adapter or `wrangler` config.
  Dynamic route handlers mean it cannot be a static Pages upload. Use
  `@opennextjs/cloudflare` (Workers) or `@cloudflare/next-on-pages` (Pages, Edge runtime — not
  audited here), and first move sessions, active matches, leaderboards, and rate limits into
  Durable Objects, KV/D1, or the scaffolded Postgres + Redis adapters.

No production deployment was performed as part of this work.

---

## Known limitations

- **In-memory store.** Sessions, matches, votes, leaderboards, weekly points, and rate-limit
  buckets live in process memory (`apps/web/lib/store.ts`, `apps/web/lib/limits.ts`). Restarting
  clears them; multiple instances do not share state. The Postgres schema and Redis helpers in
  `packages/db` are scaffolded but not wired into the route handlers.
- **Single-player only in the UI.** In the current web flow every partner is an AI persona.
  The `apps/ws` relay can pair humans but the web client does not connect to it.
- **Canned fallback without a key.** Without `DEEPSEEK_API_KEY` (or Ollama), replies come from
  the deterministic canned provider, so persona conversations are short and repetitive.
- **Moderation is minimal.** A short word blocklist, link stripping, reporting, and rate limits.
  A public launch should add a real moderation service and human review of reports.
- **No durable log deletion job in the HTTP path.** The 30-day retention claim in the terms
  corresponds to the reference schema/job (`pnpm db:retention`), not to the in-memory store.
- **Cloudflare is unverified.** No adapter, no deploy, no edge-runtime audit.
- **Performance/accessibility scores not measured.** The design targets WCAG 2.2 AA contrast,
  focus, reduced motion, and keyboard access, and was checked visually and via the Playwright
  suite, but no automated Lighthouse or axe run was recorded.
- **Chrome-only browser verification.** No Firefox/WebKit run and no physical iOS/Android device
  testing.
- **Quick mode** (choose-a-reply) exists only as a schema/protocol placeholder.
- **No accounts.** Anonymous cookie sessions only; clearing cookies loses your handle/rating.

---

## Roadmap

- [ ] Durable store adapter (Redis/Postgres or Cloudflare Durable Objects + KV) for sessions,
      matches, leaderboards, and rate limits.
- [ ] Wire the web client to `apps/ws` for real human-vs-human matchmaking, with bot fallback.
- [ ] Cloudflare deployment config, staging deploy, and real-device/Lighthouse passes.
- [ ] Light moderation integration and a reviewed report queue.
- [ ] Quick mode (pick-a-reply) as a faster secondary mode.
- [ ] Rematch / challenge-a-friend links using the verified reveal state.
- [ ] Hardening: CSP/security headers, automated accessibility checks in CI, uptime and LLM error
      monitoring.

See [`docs/phases.md`](docs/phases.md) for detail.

---

## Documentation

- [`docs/bot-engine.md`](docs/bot-engine.md) — persona system, prompt rules, humanizer, latency,
  adversarial handling, providers.
- [`docs/deployment.md`](docs/deployment.md) — launch options, Cloudflare caveats, pre-launch
  checklist.
- [`docs/phases.md`](docs/phases.md) — what is done, scaffolded, and planned.
- [`docs/verification-report.json`](docs/verification-report.json) — latest browser verification
  output (96 checks, expected 4xx diagnostics).

---

<div align="center">
  <sub>Built for the curious. Some strangers are AI. That's the game. 18+.</sub>
</div>
