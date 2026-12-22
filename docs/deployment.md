# Deployment notes

Live beta: **https://human-or-ai.phase-twine.workers.dev**

> **Host:** Cloudflare Workers via [`@opennextjs/cloudflare`](https://opennext.js.org/cloudflare).
> **Account:** temporary Cloudflare preview account `Phase Twine` created by
> `wrangler deploy --temporary`. It must be claimed at the claim URL printed by Wrangler
> within **60 minutes of creation**, or the deployment expires (after expiry the hostname
> stops resolving; a new `--temporary` deploy creates a new account, hostname and claim URL).
> To run it permanently, claim it or deploy to your own account (below).
>
> **Not `pages.dev`:** Cloudflare's Pages adapter for dynamic Next.js
> (`@cloudflare/next-on-pages`) is deprecated, and static Pages uploads cannot run this app's
> route handlers. The supported path is Workers, whose free hostname is `*.workers.dev`.
> Getting a `*.pages.dev` name would require proxying Workers through a Pages project or
> reworking every dynamic route for the legacy Pages adapter — not done or audited here.

## What runs on Cloudflare

```
apps/web/worker.ts          custom Worker entry: re-exports GameWorld, forwards fetch to .open-next/worker.js
apps/web/wrangler.jsonc     bindings, Durable Object class + migration, assets, vars
apps/web/lib/game-world.ts  GameWorld Durable Object (SQLite-backed) owning all game state
apps/web/lib/store-runtime.ts  per-request DO stub client; in-process store fallback for Node/`next dev`
apps/web/lib/match-codec.ts serialization + progress patches for DO RPC boundaries
apps/web/lib/store.ts       pure game rules (sessions, matches, queue, votes, Elo, analytics)
apps/web/lib/engine.ts      provider selection: explicit → DeepSeek key → AI binding → env → canned
packages/bot-engine/src/providers/workers-ai.ts  env.AI provider
packages/bot-engine/src/providers/deepseek.ts    DeepSeek Chat API provider (preferred when key is set)
apps/web/public/fonts/*.ttf TTFs read through the ASSETS binding by /api/og
```

### Bindings (`apps/web/wrangler.jsonc`)

| Binding | Type | Purpose |
| --- | --- | --- |
| `ASSETS` | Static assets (`.open-next/assets`) | Next.js client/static files, `/og.png`, `/fonts/*.ttf` |
| `AI` | Workers AI | Fallback LLM replies through `env.AI.run(...)` when no DeepSeek key is configured |
| `DEEPSEEK_API_KEY` | Secret (optional, recommended) | Add with `cd apps/web && npx wrangler secret put DEEPSEEK_API_KEY`; when present, DeepSeek Chat (`deepseek-chat`) is preferred over Workers AI. Never put the key in `wrangler.jsonc` or git |
| `GAME_WORLD` | Durable Object (`GameWorld`) | Single shared game state (sessions, matches, human queue, votes, ratings, reports, analytics) |
| `WORKER_SELF_REFERENCE` | Service binding to the Worker | Lets OpenNext internals reach the Worker itself |
| `SEED_DEMO` | Var (`"false"`) | Keeps demo leaderboard rows out of the deployed game |
| `LLM_MAX_TOKENS` | Var (`"60"`) | Reply token cap (openers cap at 20); keeps answers to one short line |
| `WORKERS_AI_MODEL` | Var (`"@cf/meta/llama-3.1-8b-instruct-fp8-fast"`) | Fallback Workers AI model (must be an `@cf/...` text-generation model compatible with the messages input shape) |

### Durable Object state

Workers isolates are ephemeral and not shared, so an in-memory store loses matches between
requests. `GameWorld` is one Durable Object instance (`idFromName("global")`) that serializes
access to the whole game world:

- `s:<sessionId>` anonymous sessions and ratings · `m:<matchId>` matches (including the
  serialized conversation memory, cached AI turns, adversarial categories, human votes/reveals)
  · `r:<personaKey>` persona Elo · `q:<ticket>` human queue entries · `v:<seq>` last 5,000 vote
  records · `adv:<category>` adversarial counts · `rep:<id>` reports.
- `ctx.blockConcurrencyWhile()` hydrates the in-memory `MemoryStore` from `ctx.storage` before
  the first RPC. Every mutation persists back to the object's SQLite storage, so state survives
  isolate eviction, cold starts, and Worker redeploys.
- `match-codec.ts` converts live objects (e.g. `ConversationMemory`) to plain serializable
  snapshots across the DO RPC boundary and hydrates them on the way back.
- State is cached in the DO's memory and flushed on each mutation; it is not re-read per request.
- When match history exceeds 300 entries, the oldest match is trimmed from memory and deleted
  from storage via `onMatchRemoved`.
- **Rate limits and daily token budgets are still in-process** (`apps/web/lib/limits.ts`), so
  they are approximate per isolate and reset on cold starts. Move them into the DO or Redis
  before a high-traffic launch.
- The DO is one global object: simple and consistent, but all game writes serialize through
  it. That is ample for a beta; shard by region/match for scale.

Route handlers call `await getStore()`; on Workers it creates a **fresh** DO stub for each
request (`env.GAME_WORLD.get(...)`). Do not cache stubs in module globals — reusing an I/O
object across requests throws "Cannot perform I/O on behalf of a different request". On plain
Node and during `next dev`, `getStore()` returns an async client over the in-process
`MemoryStore` (state resets on restart).

### AI partner on Workers

`apps/web/lib/engine.ts` reads Worker vars/secrets from OpenNext's context (merged over
`process.env`) and resolves the provider in this order:

1. explicit `LLM_PROVIDER` (`canned`, `openai`, `openrouter`, `groq`, `ollama`, custom, or
   `workers-ai` to force the AI binding);
2. **`DEEPSEEK_API_KEY`** → `DeepSeekProvider` (`https://api.deepseek.com/chat/completions`,
   model `deepseek-chat`, `max_tokens` 60, 8-second abortable timeout) wrapped in
   `CachingProvider`;
3. the **`AI` binding** → `CachingProvider(WorkersAIProvider(env.AI))`;
4. other provider keys → `providerFromEnv()`, else canned.

To switch the deployed Worker to DeepSeek, add the key as a secret (no rebuild needed for the
secret itself, redeploy to ship the new code that reads it):

```bash
cd apps/web
npx wrangler secret put DEEPSEEK_API_KEY     # paste the key when prompted; never commit it
pnpm --filter @hoa/web deploy:cf             # or your deploy command
```

Local equivalents: `DEEPSEEK_API_KEY=...` in `apps/web/.env.local` (Next) or
`apps/web/.dev.vars` (Wrangler). A missing key, HTTP error, timeout, empty reply or AI leak
never crashes a round: `providerFromEnv` returns the canned provider when no key exists, and
`BotEngine` falls back to the persona-aware scripted reply (or subtle seeded opener) when a
real call fails. Each AI call uses a compact ~300-word prompt, only the last 8 chat messages,
`max_tokens` 60 (openers 20), and a 0.55–1.6s length-scaled post-response pause. Workers AI
usage draws on Cloudflare's free daily neuron allocation; DeepSeek is billed to your DeepSeek
account (a 60-token cap and 8-message window keep per-round usage tiny).

### /api/og fonts

`next/og` runs inside the Worker, where the filesystem is unavailable. Fonts live in
`apps/web/public/fonts/` and the route loads them through `env.ASSETS.fetch(new Request(...))`,
falling back to an HTTP fetch on Node. Do not move them back into `apps/web/assets/` without
replacing that loader.

## Deploying

### Before you build

Set `NEXT_PUBLIC_APP_URL` to the public origin. Next.js inlines `NEXT_PUBLIC_*` at build time;
it is the base for `/r` metadata, canonical URLs, sitemap/robots and server-side share text.

```bash
export NEXT_PUBLIC_APP_URL=https://human-or-ai.phase-twine.workers.dev
```

### Own Cloudflare account (permanent)

```bash
cd apps/web
npx wrangler login                 # or export CLOUDFLARE_API_TOKEN=...
pnpm exec opennextjs-cloudflare build
pnpm exec opennextjs-cloudflare deploy
```

Or `pnpm --filter @hoa/web deploy:cf` (runs build + deploy). Wrangler applies the `v1`
migration that creates the SQLite-backed `GameWorld` class on first deploy. Deploy again to
update the Worker; DO storage is retained across deploys.

For a custom domain, add it to the Worker in the Cloudflare dashboard (or `routes` in
`wrangler.jsonc`) and rebuild with `NEXT_PUBLIC_APP_URL=https://your.domain`.

### Temporary preview account (how the live beta was deployed)

With no Cloudflare credentials, Wrangler can create a temporary preview account and print a
claim URL:

```bash
cd apps/web
NEXT_PUBLIC_APP_URL=https://human-or-ai.phase-twine.workers.dev \
  pnpm exec opennextjs-cloudflare build
OPEN_NEXT_DEPLOY=true WRANGLER_HIDE_BANNER=true pnpm exec wrangler deploy --temporary
```

Notes:

- `OPEN_NEXT_DEPLOY=true` stops Wrangler from delegating `deploy` back to the OpenNext CLI,
  which otherwise opens a remote proxy session and demands credentials before Wrangler even
  sees `--temporary`.
- The account and its claim link (valid **60 minutes** from account creation) are printed at
  the top of the deploy output. Claiming turns it into a normal account you control; unclaimed
  deployments expire. Re-running `--temporary` with an unexpired cached account reuses it (same
  hostname and claim link); after expiry it creates a new account, hostname and claim link.
- The hostname is assigned by Cloudflare (currently `human-or-ai.phase-twine.workers.dev`).
- Treat this as a demo/beta host. For a real launch use your own account and domain, and set
  `NEXT_PUBLIC_APP_URL` to that origin before building.

### Local Workers preview

```bash
pnpm install
pnpm --filter @hoa/web exec opennextjs-cloudflare build
cd apps/web && WRANGLER_HIDE_BANNER=true pnpm exec wrangler dev --port 3001 --local
```

This runs the real Worker bundle with local `AI`, `ASSETS` and `GAME_WORLD` bindings (local
DO storage lives under `apps/web/.wrangler/state`, gitignored; delete it to reset state).
Workers AI itself is not emulated locally (`env.AI` shows "not supported"), so set
`LLM_PROVIDER=canned` (or an external provider key) in `apps/web/.dev.vars` for offline local
Workers testing. Do not run `wrangler dev` and `next dev` against the same `.next` directory
at the same time; rebuild before previewing.

## Option B — plain Node host

Any long-lived Node server still works: `pnpm build && pnpm start`. On Node there is no DO:
`getStore()` uses the in-process `MemoryStore`, so state resets on restart and is not shared
between instances. Configure an LLM provider key (or accept the scripted fallback) and
`NEXT_PUBLIC_APP_URL`. Run one instance unless you wire a durable store/queue.

## Verification

- `pnpm -r test` — 138 unit tests (shared 8, bot-engine 66, web 64).
- `pnpm -r typecheck` — clean.
- Local Workers runtime (2026-12-22, after quick-chat removal + DeepSeek/persona changes):
  - **131/131** Playwright checks against `wrangler dev --local` with the real `GAME_WORLD`
    Durable Object in 191.5s, including `chat composer has no quick-chat suggestion chips — 0 found`.
  - **DeepSeek path verified end-to-end** against a local mock `chat/completions` endpoint:
    opener request used `deepseek-chat`, `max_tokens: 20`, 2 messages, 413-char system prompt;
    reply request used `max_tokens: 60`, 3 messages, 2,656-char system prompt; Worker logs
    reported `provider: "deepseek"` for `bot_opening` and `bot_turn`. Killing the mock before a
    second message returned HTTP 200 with a persona-aware fallback (`provider: "fallback"`) and
    logged `[bot-engine] deepseek failed, using scripted fallback`. No real DeepSeek API call
    was made here because no key is configured in this environment.
- Live origin on the preceding revision (`https://human-or-ai.phase-twine.workers.dev`, 2026-12-22;
  temporary preview account, claim window 60 minutes):
  - **20/20** Durable Object smoke checks (AI round, duplicate `clientId` replay, memory
    persistence across requests, vote/reveal, human queue pairing, cross-player messages and
    typing signals, both human votes, analytics, insights, leaderboard).
  - **130/130** Playwright checks in 226s, written to `docs/verification-report.json` (base =
    live origin; the 9 console/network entries are the expected negative-test 4xx responses).
  - `/api/og` returns a 155 KB 1200×630 `image/png`; landing/`/r` metadata, canonical links,
    robots and sitemap use the live origin.
  - `wrangler tail` during AI turns logged `provider: "workers-ai:@cf/meta/llama-3.1-8b-instruct-fp8-fast"`,
    Durable Object `executionModel: "durableObject"`, zero exceptions, zero fallback uses.
  - State survived a Worker redeploy: analytics showed 11 votes / 6 personas before and after
    deploying a new version (`81d77d26-103a-4290-ae15-07bc2d361e70`).
  - Free-plan CPU limits were not stress-tested; a sustained load test is still open.
  - This revision (`594798f5`, quick-chat removal + DeepSeek/persona engine, no DeepSeek key
    configured yet) was deployed to the same live host and passed a **5/5** live smoke check:
    landing/metadata, `/api/og` PNG, `chat has no quick-chat suggestion chips — 0 found`, subtle
    opener (`"hey"`), and a brief in-character Workers AI reply (`"port harcourt"`). The full
    131-check suite was run locally against the Workers runtime, not against the live origin.

## Pre-launch checklist

- [x] Cloudflare Workers adapter (`@opennextjs/cloudflare`), custom Worker entry, `wrangler.jsonc`.
- [x] Durable, shared state in a SQLite-backed Durable Object (`GameWorld`); migration `v1`.
- [x] Real LLM provider on Workers via the `AI` binding, with external providers and fallback.
- [x] `NEXT_PUBLIC_APP_URL` set for the deployed Worker build.
- [x] `/api/og` loads TTFs through `ASSETS` and returns `image/png` on the live Worker.
- [x] Temporary preview account deploy at `https://human-or-ai.phase-twine.workers.dev`.
- [ ] Add `DEEPSEEK_API_KEY` secret to the Worker and redeploy this revision, then re-run the
      131-check suite against the live origin.
- [ ] Claim the temporary account within 60 minutes, or deploy to your own Cloudflare account.
- [ ] Put the Worker on your own domain and rebuild with that `NEXT_PUBLIC_APP_URL`.
- [ ] Move rate limits/token budgets into shared storage (currently per isolate).
- [ ] Add scheduled retention cleanup. The Terms say chat logs are kept at most 30 days;
      matches are capped at 300 and deleted when evicted, but no 30-day deletion job runs yet.
- [ ] Add real moderation/report review and LLM error monitoring/alerting.
- [ ] Check free-plan limits (Workers requests/CPU, DO SQLite, Workers AI neurons) for expected traffic.
- [ ] Run Lighthouse/axe on the live origin; test on physical iOS/Android and Firefox/WebKit.
- [ ] Re-run `pnpm test`, `pnpm typecheck`, and `BASE_URL=https://your-origin node scripts/shots.mjs`.

## Rollback

Redeploy a previous Worker version from the Cloudflare dashboard or with Wrangler; Durable
Object storage survives Worker deploys, so game state remains. The DO migration is
forward-only. Deleting the `GameWorld` object/namespace clears all live game data, and
deleting an unclaimed temporary account removes the deployment.
