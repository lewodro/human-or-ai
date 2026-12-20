<div align="center">

  <h1>Human or AI</h1>

  <p><strong>60 seconds. One anonymous stranger. One question: human, or AI?</strong></p>

  <p>
    <img alt="Next.js 15.5" src="https://img.shields.io/badge/Next.js-15.5-242420?style=flat-square&logo=nextdotjs&logoColor=white" />
    <img alt="React 19" src="https://img.shields.io/badge/React-19-242420?style=flat-square&logo=react&logoColor=61DAFB" />
    <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-242420?style=flat-square&logo=tailwindcss&logoColor=38BDF8" />
    <img alt="TypeScript 5.9" src="https://img.shields.io/badge/TypeScript-5.9-242420?style=flat-square&logo=typescript&logoColor=3178C6" />
    <img alt="Tests: 113 passing" src="https://img.shields.io/badge/tests-113_passing-D9EF9C?style=flat-square&labelColor=242420" />
    <img alt="Status: pre-launch" src="https://img.shields.io/badge/status-pre--launch-B9B4F5?style=flat-square&labelColor=242420" />
  </p>
</div>

---

**Human or AI** is a browser party game for the AI era. You get matched into a private chat
with an anonymous stranger for 60 seconds. Talk about anything — then bet on whether you were
talking to a person or a machine, and how sure you are. The reveal shows what actually happened,
which tells gave it away (or didn't), and how your instincts move your rating.

No account. No download. Free to play. 18+.

> **Status: pre-launch release candidate.** Both game modes are complete and verified against a
> production build: **you vs. an AI persona** powered by a real LLM (with a persona-aware
> fallback when no model is configured), and **real human-vs-human matches** through the app's
> HTTP matchmaking queue. The launch target is **https://humanorai.pages.dev**, but nothing has
> been deployed there yet and no Cloudflare adapter is checked in — see
> [Deployment](#deployment).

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
share result pages, dynamic OG cards, challenge entry, empty states, and error pages.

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
- **Real LLM partners that text like people**: every AI reply is generated by a real model
  (DeepSeek, OpenAI, OpenRouter, Groq, any OpenAI-compatible endpoint, or a local Ollama model)
  from a per-persona prompt with few-shot examples and full conversation memory. It mirrors your
  energy and length: "hii" → "hey" or "hey wbu", "wsp" → "nm u?", "where u from" → "florida wbu"
  or "austin", "what do u do for fun" → "hiking mostly". It answers the actual question first,
  rarely asks one back (never two in a row), and follow-ups remember what you said. With no key,
  a persona-aware scripted fallback behaves the same way and keeps the game playable.
- **Human vs. human**: two players who press *Play* within 4 seconds are paired through the
  app's HTTP matchmaking queue (`/api/match/queue`), exchange live messages with a typing
  indicator, can refresh without losing the chat, and vote on each other (truth = human,
  zero-sum Elo between the two players).
- **Bot personas** with seeded life facts (including region/city), memory, and three difficulty
  tiers that adapt to your recent accuracy.
- **Humanizer**: caps length, strips markdown, applies personas' casing/punctuation habits, slang,
  typos, occasional `*corrections`, the crying emoji 😭 only, and double-texts.
- **Typing latency**: reading time, thinking time, WPM, pauses, deleted/retyped messages, and rare
  distractions — with real model latency subtracted so waits stay natural.
- **In-character resilience**: prompt injection, identity probes, coding/math requests, and spam
  get answered in character without breaking the illusion.
- **Motion with care**: springy message bubbles, matching radar/sweep animation, staggered
  reveals, confetti burst, guess-card springs, urgent timer pulse, and a typing indicator —
  all disabled or shortened under `prefers-reduced-motion`.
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
- **Stateless shareable result pages** at `/r?t=…&g=…&c=…&p=…&s=…&d=…&a=…&pl=…&yl=…`: the whole
  result (truth, guess, confidence, score, rating change, accuracy and both last chat lines) is
  encoded in the URL, so a shared link needs no database lookup and keeps working across restarts,
  redeploys and instances. Invalid or missing params render a generic 60-second challenge (200).
- **Dynamic OG cards** at `/api/og?…` (`next/og` `ImageResponse`, 1200×630): per-result title,
  "IT WAS AI." / "IT WAS HUMAN." verdict, `CALLED IT` / `GOT FOOLED` pill, both chat bubbles,
  score line, character art and the request host. Falls back to `/og.png` if rendering fails.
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
  `NEXT_PUBLIC_APP_URL` (default `https://humanorai.pages.dev`).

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
│   │   │   ├── play/             # game screen (`?ref=share` → challenge copy)
│   │   │   ├── r/                # stateless shared-result page (+ OG/Twitter metadata)
│   │   │   ├── leaderboard/      # rankings
│   │   │   ├── insights/         # aggregate stats
│   │   │   ├── terms/            # terms & safety
│   │   │   ├── manifest.ts, robots.ts, sitemap.ts
│   │   │   └── api/              # game, match queue, typing, leaderboard, analytics, report, og
│   │   ├── assets/fonts/         # TTFs bundled for the /api/og ImageResponse route
│   │   ├── components/
│   │   │   ├── brand/            # Logo, Characters, HeroScene
│   │   │   ├── game/             # chat, guess, reveal, share card, errors
│   │   │   ├── share/            # /r result view + generic challenge fallback
│   │   │   ├── site/             # header, footer
│   │   │   ├── ui/               # Button, SpeechBubble, States
│   │   │   └── ThemeProvider, AgeGate, ExampleChat, LeaderboardTabs
│   │   ├── lib/                  # game state machine, store, engine, safety, viral share logic
│   │   └── tests/                # 53 Vitest tests for web-layer logic
│   └── ws/                       # Optional WebSocket relay scaffold (not used by the web client)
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

That's it. With no API key the bot engine uses a persona-aware scripted fallback, so every
round works offline. To play against a real LLM, set any supported provider key in
`apps/web/.env.local` (for example `DEEPSEEK_API_KEY`, `OPENAI_API_KEY`,
`OPENROUTER_API_KEY`, or `GROQ_API_KEY`), or point `LLM_PROVIDER=ollama` at a local model
such as `OLLAMA_MODEL=qwen2.5:3b`.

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
| `LLM_PROVIDER` | auto-detected from keys, else `canned` | web | `deepseek` \| `openai` \| `openrouter` \| `groq` \| `openai-compatible` \| `ollama` \| `canned` |
| `DEEPSEEK_API_KEY` / `DEEPSEEK_BASE_URL` / `DEEPSEEK_MODEL` | — / `https://api.deepseek.com` / `deepseek-chat` | web (server) | DeepSeek provider |
| `OPENAI_API_KEY` / `OPENAI_MODEL` / `OPENAI_BASE_URL` | — / `gpt-4o-mini` / OpenAI default | web (server) | OpenAI or any OpenAI-style endpoint |
| `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` | — / `openai/gpt-4o-mini` | web (server) | OpenRouter |
| `GROQ_API_KEY` / `GROQ_MODEL` | — / `llama-3.3-70b-versatile` | web (server) | Groq |
| `LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL` | — | web (server) | Generic OpenAI-compatible endpoint (Together, LM Studio, vLLM, custom…) |
| `OLLAMA_BASE_URL` / `OLLAMA_MODEL` | `http://localhost:11434` / `llama3.1` | web (server) | Local model provider (`LLM_PROVIDER=ollama`) |
| `LLM_TIMEOUT_MS` / `LLM_MAX_TOKENS` | `8000` / `140` | web | Per-reply guardrails |
| `DAILY_TOKEN_BUDGET` | `2000000` | web | Global daily token cap |
| `DAILY_TOKEN_BUDGET_PER_IP` | `200000` | web | Per-IP daily token cap |
| `NEXT_PUBLIC_APP_URL` | `https://humanorai.pages.dev` (code default; `.env.example` sets `http://localhost:3000`) | web | Canonical origin for metadata, sitemap, `/r` canonical + OG image URLs, server-side share links. Set it to the public origin in production or X cards will point at the wrong host |
| `ADMIN_TOKEN` | — | web | If set, gates `GET /api/analytics?token=…` |
| `SEED_DEMO` | `false` in production unless set | web | When `true` (or non-production unset), seeds demo leaderboard rows. `.env.example` copies `true` for local dev — set it to `false` in production |
| `NEXT_PUBLIC_WS_URL` / `WS_PORT` | `ws://localhost:8787` / `8787` | ws | Optional relay scaffold; unused by the web client (which uses `/api/match/queue`) |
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
| `pnpm dev:ws` | Optional standalone WebSocket relay on `:8787` (scaffold; not used by web) |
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

### Unit tests — 113 passing

```
packages/shared      8 tests    scoring, streak multiplier, Elo zero-sum, difficulty, round constants
packages/bot-engine 52 tests    persona determinism, humanizer, latency, adversarial, engine,
                                persona-aware fallback & pacing, OpenAI-compatible provider,
                                prompt few-shot examples, reply shaping
apps/web            53 tests    safety filter, geo headers, share text, store/analytics,
                                human queue, human match helpers, viral share links & copy
```

`apps/web` tests use Vitest with the `@` alias pointed at `apps/web/` and avoid server-only
modules (`next/headers`) so they run without a Next.js runtime.

### Browser verification — 128/128 checks

[`scripts/shots.mjs`](scripts/shots.mjs) drives the real production build over HTTP in headless
Google Chrome — nothing is mocked. The last run (2026-12-20, against `next start` on port 3001)
passed **128/128 checks in 208s** and wrote [`docs/verification-report.json`](docs/verification-report.json).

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

The 9 console/network entries in the report are the expected 4xx responses from those negative
API tests and the deliberate 404-page visit — not failures.

**Not measured in this pass:** Lighthouse scores, real-device Safari/iOS/Android testing, and
tests against a deployed origin. The browser checks use Chrome device emulation.

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["Next.js client<br/>landing · play · reveal · /r result · leaderboard · insights"]
  end

  subgraph Web["apps/web — Next.js App Router"]
    API["Route handlers<br/>/api/game/* · /api/match/queue · /api/leaderboard · /api/report · /api/analytics"]
    OG["Dynamic OG cards<br/>/api/og → 1200×630 PNG + TTF fonts"]
    ENGINE["Bot engine<br/>persona · prompt · humanizer · latency · memory"]
    STORE[("Shared store<br/>sessions · matches · human queue (in-memory today)")]
  end

  subgraph Providers["LLM provider interface — server only"]
    DS["DeepSeek / OpenAI / OpenRouter /<br/>Groq / OpenAI-compatible"]
    OL["Ollama (local)"]
    CN["Persona-aware fallback"]
  end

  WS["apps/ws — optional WebSocket relay scaffold (not used)"]

  UI -->|"HTTP (same origin) + polling"| API
  API --> ENGINE
  ENGINE --> DS & OL & CN
  API --> STORE
  UI -.->|"metadata + card image"| OG
  UI -.-x|"not connected"| WS
```

### Request flow

1. `POST /api/match/queue` → rate-limit check, leaves any queue/active match for this session,
   joins the human queue. If another human is waiting, pairs both immediately and returns the
   match (`status: "matched"`, `opening: []`, 60-second timestamps); otherwise returns a ticket
   and `waitMs: 4000`. `GET /api/match/queue?ticket=…` polls for a pairing; after 4 seconds the
   client falls back to `POST /api/game/start`.
2. `POST /api/game/start` → rate-limit check, picks an adaptive difficulty, creates a seeded
   persona and a 60-second match, generates a scripted opening line, and returns the match id,
   timestamps, rating, streak, and opening messages. No persona details are returned.
3. `POST /api/game/[id]/message` → ownership check, timeout check, `clientId` idempotency,
   safety filter, link stripping. **Human match:** publishes the message to the shared log
   (delivered to the other player by their 600 ms state poll). **Bot match:** token budget, LLM
   completion with persona prompt + memory, humanizer, duplicate guard, latency plan with model
   time compensated. Returns `{ messages, timeLeftMs }`.
4. `POST /api/game/[id]/typing` → signals "still typing" to the other human (3.2 s TTL, rate-limited).
5. `POST /api/game/[id]/vote` → validates guess/confidence, computes correctness, points, streak,
   tells, and accuracy. Bot matches: Elo vs. the persona profile. Human matches: Elo is zero-sum
   against the other player's session, and each player gets their own reveal. Returns the full
   `RevealPayload` and updates leaderboard/insight aggregates.
6. `GET /api/game/[id]/state` → lets a reload resume an in-progress round (or a live human chat,
   including partner typing state) or re-render a reveal without leaking hidden information;
   messages are mapped into the viewer's own perspective.
7. `GET /api/leaderboard?scope=global|weekly|country` → ranked anonymous entries plus the
   caller's own row.
8. `GET /api/analytics` → aggregate insights (optionally gated by `ADMIN_TOKEN`).
9. `GET /r?t=…&g=…&c=…&p=…&s=…&d=…&a=…&pl=…&yl=…` → stateless shared-result page. The query is
   decoded and clamped by `lib/viral.ts`; the page returns `generateMetadata` with
   `summary_large_image` pointing at `/api/og?...` and renders a generic challenge if the params
   are invalid. `GET /api/og` reads bundled TTFs and renders the 1200×630 PNG with `ImageResponse`
   (Node runtime, cached `s-maxage=86400`, redirects to `/og.png` on failure).

### Bot engine highlights

`@hoa/bot-engine` is provider-agnostic and runs only on the server:

- **Persona generator** (`src/persona.ts`): archetype (including dull `low-effort` and `guarded`
  people), age, country, region, city, job, hobbies, mood, texting style, WPM, typo rate, slang,
  and 3–5 consistent facts. Same seed ⇒ same persona.
- **Prompt** (`src/prompt.ts`): persona + region/city + facts + memory + strict texting rules
  (short, answer the actual question, answer "where u from" with the region/city plus sometimes
  "wbu", match the other person's message length, never sound like an assistant), persona-specific
  few-shot examples of the exact desired replies, plus in-character guidance when a player probes for AI.
- **Reply shaping** (`src/replyStyle.ts`): incoming messages get a word budget (5 words for "hii" /
  "wsp", 6 for ≤ 3 words, up to 18 for long messages), the humanizer enforces it, and a model's
  trailing counter-question is trimmed when the partner already asked something — so the AI
  can't write paragraphs at a one-word message or ask twice in a row.
- **Conversation memory** (`src/memory.ts`): facts, last 10 lines in the prompt transcript, and
  the last 20 turns replayed as real chat messages so follow-ups stay contextual.
- **Humanizer** (`src/humanizer.ts`): strips markdown/lists/code, caps words, applies style and
  slang, injects typos/corrections, only ever the crying emoji 😭 at the persona's rate (every other
  emoji the model emits is stripped), and splits double-texts. Any AI
  self-reference is replaced with an in-character fallback.
- **Latency** (`src/latency.ts`): reading + thinking + chars/WPM with jitter, typing start/stop
  segments, pauses, retyping, and rare distractions. Model call time is subtracted from the
  client's typing plan so slow models still feel natural.
- **Persona-aware fallback** (`src/fallback.ts`): when no model is configured, the model fails,
  or it repeats itself, replies still use the persona's region, job, name, pets, food, hobbies,
  and opinions — with the same tiny-text pacing ("hii" → "hey", "wsp" → "nm u?", "where u from" →
  "texas wbu" / "newcastle"), rare non-consecutive questions, history-aware "wbu" answers and no
  verbatim repeats.
- **Adversarial handling** (`src/adversarial.ts`): detects instruction injection, identity
  probes, math, code, spam, and non-English; responds in character, never confesses, and records
  only the category for insights.
- **Difficulty** (`src/difficulty.ts`): `easy` for struggling players, `hard` for sustained
  accuracy, `medium` by default, aiming for a 55–65% crowd accuracy band.
- **Providers** (`src/providers/`): `LlmProvider` interface with a generic OpenAI-compatible
  client (OpenAI, OpenRouter, Groq, Together, LM Studio…), DeepSeek, Ollama, deterministic
  canned, request caching, and timeout fallback. See [`docs/bot-engine.md`](docs/bot-engine.md).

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

- **Node host today:** deploy the Next.js build with a provider key (e.g. `DEEPSEEK_API_KEY`)
  and `NEXT_PUBLIC_APP_URL` set. Run a single instance until the store is durable — the current
  in-memory store resets on restart, is not shared across instances, and human pairings only
  work when both players reach the same instance.
- **Cloudflare Pages/Workers:** the repo has **no** Cloudflare adapter or `wrangler` config.
  Dynamic route handlers mean it cannot be a static Pages upload. Use
  `@opennextjs/cloudflare` (Workers) or `@cloudflare/next-on-pages` (Pages, Edge runtime — not
  audited here), and first move sessions, active matches, leaderboards, and rate limits into
  Durable Objects, KV/D1, or the scaffolded Postgres + Redis adapters.

No production deployment was performed as part of this work.

---

## Known limitations

- **In-memory store.** Sessions, matches, votes, leaderboards, weekly points, the human queue,
  and rate-limit buckets live in process memory (`apps/web/lib/store.ts`, `apps/web/lib/limits.ts`).
  Restarting clears them; multiple instances do not share state. The Postgres schema and Redis
  helpers in `packages/db` are scaffolded but not wired into the route handlers.
- **Human matching is in-process.** Two waiting humans are paired only if they join on the same
  instance. Live human messages arrive by 600 ms polling of the state endpoint (with typing
  indicators), not a push socket; a durable shared queue plus push transport would need Redis or
  the `apps/ws` relay.
- **Model quality depends on the configured provider.** With no key (or if the model errors or
  repeats itself), replies fall back to a persona-aware scripted engine — varied and specific,
  but less free-form than a real LLM.
- **Moderation is minimal.** A short word blocklist, link stripping, reporting, and rate limits.
  A public launch should add a real moderation service and human review of reports. This matters
  more now that two real people can talk to each other.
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
      matches, leaderboards, the human queue, and rate limits.
- [x] Real human-vs-human matchmaking in the web app with a 4-second bot fallback.
- [ ] Push transport (WebSocket relay or SSE) and region/language matching for human pairs.
- [ ] Cloudflare deployment config, staging deploy, and real-device/Lighthouse passes.
- [ ] Light moderation integration and a reviewed report queue.
- [ ] Quick mode (pick-a-reply) as a faster secondary mode.
- [x] Shareable result links (`/r?…`, stateless), dynamic OG cards (`/api/og`), transcript-backed
      X copy, and a challenge-flavored entry (`/play?ref=share`).
- [ ] Friend rematch: both players opt in after a human-vs-human reveal and get re-paired.
- [ ] Live social proof on the landing page (rounds played, fooled rate) from a stats endpoint.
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
  output (128 checks, expected 4xx diagnostics).

---

<div align="center">
  <sub>Built for the curious. Some strangers are AI. That's the game. 18+.</sub>
</div>
