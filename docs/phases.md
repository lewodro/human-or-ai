# Phases & current state

## Design overhaul — done

- [x] "Playful intelligence" design system: warm paper + ink, human peach, AI lavender, lime
      success, coral error; optional dark theme with no flash on load
- [x] Space Grotesk Variable (display) + DM Sans Variable (body), self-hosted
- [x] Original `humanorai.` wordmark with split-circle `o`, two SVG characters, favicon,
      apple icon, and 1200×630 OG image
- [x] Rebuilt landing page (hero, statement band, how-to-play, interactive example chat,
      exhibit cards, closing CTA) and 18+ age gate
- [x] Redesigned game journey: matchmaking, one-screen chat, decision cards + confidence
      slider, choreographed reveal, share panel
- [x] Canvas share cards: 1080×1080 and 1200×630 PNG downloads
- [x] Leaderboard tabs, Insights page, Terms & safety page, custom 404
- [x] Mobile-first layout verified 320–1920 px, landscape chat viewport, reduced-motion support

## (a) Single-player vs bot — done

- [x] Next.js 15 App Router + React 19 + TypeScript + Tailwind CSS v4
- [x] Seeded persona generation, including dull/low-effort and guarded people
- [x] Real LLM replies via DeepSeek, OpenAI, OpenRouter, Groq, any OpenAI-compatible endpoint,
      or Ollama — with a persona-aware fallback when no key is set or the model fails
- [x] Humanizer: typos, style, slang, 😭-only emoji, splits, length caps, AI-leak guard
- [x] Latency/typing plan with pauses, retyping, and distraction; model latency compensated
- [x] Conversation memory (10-line prompt transcript + 20 chat turns) and in-character
      adversarial handling
- [x] Difficulty tiers from recent accuracy
- [x] 60-second round, vote + confidence slider, reveal with tells
- [x] Scoring, streak multiplier, Elo vs persona profile
- [x] Resume-safe rounds (`GET /api/game/[id]/state`), idempotent sends (`clientId`),
      and server-persisted reveals
- [x] Safety: age gate, filter, link stripping, report, rate limits, token budgets,
      shadow-ban heuristic, terms
- [x] 113 unit tests (shared 8, bot-engine 52, web 53)
- [x] Playwright verification suite: 128 checks against a production build

## (b) Human matchmaking — live in the web app

Two real people who press *Play* within the 4-second wait window are paired over the web
app's HTTP matchmaking queue (`/api/match/queue`), chat live with typing indicators, and
vote on each other. A lone waiter falls back to an AI partner after 4 seconds — the client
cannot tell whether a human would have come.

- [x] HTTP queue in the Next.js app: `POST /api/match/queue` (join/leave),
      `GET /api/match/queue?ticket=…` (poll); 4-second wait (`HUMAN_WAIT_MS`) before bot fallback
- [x] Shared human `MatchState` (`participants`, per-session `humanVotes` / `reveals`,
      `abandonedBy`, `typing`), messages mapped per viewer (`player` = you, `partner` = them)
- [x] Live message delivery via shared log + 600 ms state polling, with typing indicator
      (`POST /api/game/[id]/typing`, 3.2 s TTL, throttled client pings)
- [x] Idempotent human sends by `clientId`; resume after refresh restores live flag, log, typing
- [x] Human votes: truth is `human`, zero-sum Elo against the other player's session,
      per-session reveal, tells derived from the other person's real messages
- [x] Leaving mid-match abandons it for both players (unless the leaver already voted)
- [x] Same 60-second timer, UI, scoring, and reveal for human and AI partners
- [x] Playwright check: two browser contexts pair into the same match, exchange messages,
      see typing, resume after refresh, and both see `partner: human`
- [ ] Durable queue + store for multiple instances (`@hoa/db` Redis helpers exist)
- [ ] Move the live channel from polling to the `apps/ws` relay or SSE for lower latency
- [ ] Region/language matching for human pairs

`apps/ws` remains an optional standalone WebSocket relay scaffold with the same protocol
(`@hoa/shared`), 60-second rounds, and 4-second bot fallback; the web client does not connect
to it.

## (c) Leaderboards, insights, share cards — done in-app

- [x] Elo per player and per persona profile (and player-vs-player for human matches)
- [x] Global / weekly / country tabs, ISO-week reset in memory, honest empty state
- [x] Share text, X intent, native share, and downloadable PNG cards
- [x] Stateless shareable result links (`/r?…`, no DB lookup), dynamic 1200×630 OG cards
      (`/api/og`), transcript-backed X copy (hook + partner quote + score + CTA, separate
      `text`/`url` params), and challenge landing (`/play?ref=share`)
- [ ] Friend rematch (both players opt in after a human reveal) and live social-proof stats
      on the landing page
- [x] Aggregate Insights page (accuracy, difficulty, personas, tells, adversarial probes)
- [x] Remove demo seeding in production (`SEED_DEMO=false`); demo rows exist only in dev
- [ ] Durable leaderboard storage (Redis sorted sets or Postgres)
- [ ] Accounts / cross-device identity (optional, not planned for launch)

## (d) Quick mode — planned

- [x] `mode` column and protocol field
- [ ] Generate 3–4 plausible reply options per turn with the same persona/engine
- [ ] Partner picks from options too
- [ ] UI toggle on `/play`
- [ ] Separate analytics split by mode

Design note: quick mode reuses the persona, memory, and humanizer. The LLM produces candidate
replies, the humanizer trims them into plausible options, and the player's choice is what the
partner sees. Ship it as a secondary mode because free typing reveals far more about both players.

## Launch readiness — open items

- [ ] Durable shared store before running more than one instance or restarting in production
- [ ] Cloudflare adapter/config and a staging deploy at `humanorai.pages.dev` (see
      [`deployment.md`](deployment.md))
- [ ] Lighthouse/axe run, real iOS + Android device pass, Firefox/WebKit pass
- [ ] Real moderation provider and report review workflow
- [ ] Monitoring for LLM failures and 5xx responses
