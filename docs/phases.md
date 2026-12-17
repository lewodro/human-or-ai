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
- [x] DeepSeek + Ollama + canned providers behind one interface (server only)
- [x] Humanizer: typos, style, slang, emoji, splits, length caps, AI-leak guard
- [x] Latency/typing plan with pauses, retyping, and distraction
- [x] Conversation memory and in-character adversarial handling
- [x] Difficulty tiers from recent accuracy
- [x] 90-second round, vote + confidence slider, reveal with tells
- [x] Scoring, streak multiplier, Elo vs persona profile
- [x] Resume-safe rounds (`GET /api/game/[id]/state`), idempotent sends (`clientId`),
      and server-persisted reveals
- [x] Safety: age gate, filter, link stripping, report, rate limits, token budgets,
      shadow-ban heuristic, terms
- [x] 64 unit tests (shared 7, bot-engine 25, web 32)
- [x] Playwright verification suite: 96 checks against a production build

## (b) Human matchmaking — scaffolded

`apps/ws` is a working relay, but the web client still talks only to the HTTP single-player API.

- [x] WebSocket protocol in `@hoa/shared`
- [x] In-memory queue, immediate pairing of two waiting humans
- [x] 5-second fallback to a bot match (same wire shape, persona never exposed)
- [x] Chat relay, typing relay, 90-second timer, votes, reveal
- [x] Bot replies in the relay via the same engine
- [ ] Wire the web client to the relay
- [ ] Durable queue for multiple instances (`@hoa/db` Redis helpers exist)
- [ ] Persist matches/messages/votes from the relay
- [ ] Reconnect handling and session auth for the relay
- [ ] Queue policy that guarantees a waiting human is never stranded

## (c) Leaderboards, insights, share cards — done in-app

- [x] Elo per player and per persona profile
- [x] Global / weekly / country tabs, ISO-week reset in memory, honest empty state
- [x] Share text, X intent, native share, and downloadable PNG cards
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
