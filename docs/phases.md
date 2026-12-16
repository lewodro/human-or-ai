# Phases

## (a) Single-player vs bot — done

- [x] Next.js App Router + TypeScript + Tailwind, dark monospace theme
- [x] Seeded persona generation, including dull/low-effort people
- [x] DeepSeek + Ollama + canned providers behind one interface (server only)
- [x] Humanizer: typos, style, slang, emoji, splits, length caps, AI-leak guard
- [x] Latency/typing plan with pauses and distraction
- [x] Conversation memory and in-character adversarial handling
- [x] Difficulty tiers from recent accuracy
- [x] 90s round, vote + confidence slider, reveal with tells
- [x] Scoring, streak multiplier, Elo vs persona profile
- [x] Leaderboard (global/weekly/country) + share card
- [x] Analytics dashboard
- [x] Safety: age gate, filter, report, rate limits, budgets, shadow-ban, terms
- [x] Tests for bot engine and scoring

## (b) Human matchmaking — scaffolded

`apps/ws` is a working relay:

- [x] WebSocket protocol in `@hoa/shared`
- [x] In-memory queue, immediate pairing of two waiting humans
- [x] 5s fallback to a bot match (same wire shape, persona never exposed)
- [x] Chat relay, typing relay, 90s timer, votes, reveal
- [x] Bot replies in the relay via the same engine
- [ ] Wire the web client to the relay
- [ ] Redis-backed queue for multiple instances (`@hoa/db` helpers exist)
- [ ] Persist matches/messages/votes to Postgres from the relay
- [ ] Reconnect handling and session auth for the relay
- [ ] Coin-flip / queue policy that guarantees a waiting human is never stranded

The web client currently uses HTTP single-player, so humans are not matched in the web UI yet.

## (c) Leaderboards + share cards — done in-app

- [x] Elo per player and per persona profile
- [x] Global / weekly / country tabs, ISO-week reset in memory
- [x] Share text + downloadable PNG card
- [ ] Redis sorted sets for production leaderboards
- [ ] OAuth or wallet login (optional, later)

## (d) Quick mode — planned

- [x] `mode` column and protocol field
- [ ] Generate 3–4 plausible reply options per turn (same persona/engine)
- [ ] Partner picks from options too
- [ ] UI toggle on `/play`
- [ ] Separate analytics split by mode

Design note: quick mode reuses the persona, memory, and humanizer. The LLM produces candidate replies, the humanizer trims them into plausible options, and the player's chosen option is what the partner sees. It should ship as a secondary mode because free typing reveals far more about both players.
