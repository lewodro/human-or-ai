# Phases & current state

## Design overhaul — done

- [x] "Playful intelligence" design system: warm paper + ink, human peach, AI lavender, lime
      success, coral error; full dark theme with no flash on load and an animated, accessible
      sliding sun/moon switch in the header (spring knob, icon cross-fade, persists choice,
      respects reduced motion)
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
- [x] Grounded persona templates: pool of 12 regular-person situations sampled fresh every AI
      round (college student, office worker, casual gamer, commuter, waiting in line, …) with
      consistent job/age/mood; no forced slang injection
- [x] Real LLM replies via DeepSeek Chat (`DEEPSEEK_API_KEY`, preferred when set, `max_tokens`
      60, 8-message history window, compact prompt, dynamic opener), Cloudflare Workers AI
      (`AI` binding fallback), OpenAI, OpenRouter, Groq, any OpenAI-compatible endpoint, or
      Ollama — with a persona-aware fallback when no model is configured or the provider fails
- [x] Humanizer: tone mirroring, typos, style, 😭-only emoji, splits, length caps, AI/assistant-leak
      guard; no slang injection
- [x] Latency/typing plan with pauses, retyping, and distraction; model latency compensated
      with a 0.55–1.6s length-scaled minimum post-response pause
- [x] Conversation memory: full transcript in store, last 8 messages sent as the sliding window;
      in-character adversarial handling; memory serializes across Durable Object RPC/storage
- [x] Difficulty tiers from recent accuracy, starting new players on `hard` (medium typo/emoji
      dampening raised to 0.8 / 0.9)
- [x] 60-second round, vote + confidence slider, reveal with tells
- [x] Scoring, streak multiplier, Elo vs persona profile
- [x] Resume-safe rounds (`GET /api/game/[id]/state`), idempotent sends (`clientId`),
      and server-persisted reveals
- [x] Safety: age gate, filter, link stripping, report, rate limits, token budgets,
      shadow-ban heuristic, terms
- [x] 148 unit tests (shared 8, bot-engine 66, web 74)
- [x] Playwright verification suite: 131 checks (production build / local Workers runtime with
      real Durable Object; live Worker was verified at 130 checks before the quick-chat removal
      added the 131st check)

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
- [x] Durable shared queue/store via the `GameWorld` Durable Object on Cloudflare Workers
      (survives isolate eviction, restarts and redeploys; one global object serializes writes)
- [ ] Move rate limits/token budgets into shared storage (still per-isolate in `lib/limits.ts`)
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
- [x] Durable leaderboard/insights/vote storage via the Durable Object on Workers
      (`@hoa/db` Redis/Postgres adapters remain optional/unwired)
- [ ] Accounts / cross-device identity (optional, not planned for launch)

## (d) Cloudflare deployment — live beta

- [x] `@opennextjs/cloudflare` build + custom Worker entry `apps/web/worker.ts` re-exporting
      `GameWorld` and forwarding fetch to the OpenNext handler
- [x] `wrangler.jsonc`: `ASSETS`, `AI`, `GAME_WORLD` Durable Object binding + `v1`
      `new_sqlite_classes` migration, `SEED_DEMO=false`, `WORKERS_AI_MODEL`
- [x] Single `GameWorld` Durable Object owns sessions, matches (with serialized memory and
      turn cache), human queue, votes, persona Elo, reports, and adversarial counts; fresh DO
      stub per request (no cross-request I/O reuse)
- [x] `/api/og` reads TTFs from `public/fonts` through the `ASSETS` binding on Workers
- [x] Workers AI provider (`env.AI`) with request cache, timeout, and scripted fallback;
      server log records provider per AI turn and fallback reason
- [x] Live standalone on the owner's Cloudflare account: primary
      `https://isithumanorai.pages.dev` (Pages `_worker.js` proxy) → Worker
      `https://human-or-ai.humanorai.workers.dev`. No custom domain attached.
- [x] Workers Paid active ($5/mo): repeated production requests stay at 200 (no 1102 CPU throttle).
- [x] Live verification (earlier temp revision): 20/20 DO smoke checks, Workers AI replies
      confirmed via `wrangler tail` (`provider: workers-ai:@cf/meta/llama-3.1-8b-instruct-fp8-fast`,
      DO execution, 0 exceptions), live pages, `/api/og` PNG, canonical `/r` metadata, 130/130
      Playwright checks
- [x] Quick-chat starter chips removed from the chat composer (plain message box only)
- [x] DeepSeek Chat provider preferred when `DEEPSEEK_API_KEY` is set; provider priority and
      fallback unit-tested (148 tests) and verified with a local Worker + mock DeepSeek endpoint
- [x] Production revision deployed to the owner's account (no temporary account), built with
      `NEXT_PUBLIC_APP_URL=https://isithumanorai.pages.dev`; standalone live site
      `isithumanorai.pages.dev` passed **131/131** Playwright checks in 217.7s on 2026-12-25
      (Workers Paid), report in `docs/verification-report.json`
- [x] `DEEPSEEK_API_KEY` added to the live Worker; `wrangler tail` showed `provider: "deepseek"`
      for `bot_opening` and `bot_turn`, and DeepSeek replies averaged ~3.4 words with 0 assistant
      leaks / 0 bad emoji
- [x] DeepSeek → Workers AI → scripted fallback chain (`withFallback`), 20 grounded personas with
      per-persona typing quirks, identity-deflection variety guidance, `pnpm eval:ai` harness
      with adversarial probes
- [x] Spend + security hardening: global paid-AI daily cap (`AI_DAILY_TURN_LIMIT=2500`, persisted
      in the DO, free fallback past the cap), `/api/analytics` closed unless `ADMIN_TOKEN` set,
      `Secure` cookie on HTTPS, `cf-connecting-ip` for per-user rate limits, matched human-queue
      ticket keeps its full 60s window from pairing time
- [x] Redeployed with the above (Worker version `99cdfc95`, 2026-12-25) and verified live:
      `/api/analytics` → 404 with no/invalid token, session cookie `Secure; HttpOnly; SameSite=lax`,
      `wrangler tail` showed **31/31 DeepSeek turns** (0 Workers AI, 0 fallback, 0 exceptions,
      0 budget-exhausted events), and a 3-round `pnpm eval:ai` run produced 31 replies, avg 3.2
      words, max 6, 0 assistant leaks, 0 model confessions, 0 code leaks, 0 bad emoji, and 6/6
      unique identity deflections across probes.
- [ ] Move per-IP rate limits/token budgets into shared storage; scheduled 30-day retention cleanup

## (e) Quick mode — planned

- [x] `mode` column and protocol field
- [ ] Generate 3–4 plausible reply options per turn with the same persona/engine
- [ ] Partner picks from options too
- [ ] UI toggle on `/play`
- [ ] Separate analytics split by mode

Design note: quick mode reuses the persona, memory, and humanizer. The LLM produces candidate
replies, the humanizer trims them into plausible options, and the player's choice is what the
partner sees. Ship it as a secondary mode because free typing reveals far more about both players.

## Launch readiness — open items

- [x] Durable shared store for sessions, matches, votes, queue and leaderboards (`GameWorld` DO)
- [x] Cloudflare Workers adapter/config, Workers AI, and a live beta deploy
- [ ] Claim the temporary Cloudflare account within its 60-minute window, or deploy to your own
      account (`npx wrangler login` then `pnpm --filter @hoa/web deploy:cf`) with your own domain
- [ ] Move rate limits (and daily token budgets) into shared storage
- [ ] Scheduled retention cleanup so the Terms' 30-day log claim is enforced automatically
- [ ] Lighthouse/axe run, real iOS + Android device pass, Firefox/WebKit pass, load test
- [ ] Real moderation provider and report review workflow
- [ ] Monitoring/alerting on LLM fallback logs and 5xx responses (provider logging is in place)
