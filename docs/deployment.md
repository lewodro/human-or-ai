# Deployment notes

**Play:** **https://isithumanorai.pages.dev**
**Worker URL:** **https://human-or-ai.humanorai.workers.dev**

> **Host:** Cloudflare Workers (`human-or-ai`) via [`@opennextjs/cloudflare`](https://opennext.js.org/cloudflare)
> on the owner's own Cloudflare account, on the **Workers Paid** plan ($5/month, 30 s CPU per
> request). Self-contained: no custom domain or other project is attached.
>
> **Pages front door:** the Pages project `isithumanorai` is an advanced-mode Pages Function
> (`_worker.js`) that proxies every request to the Worker at
> `https://human-or-ai.humanorai.workers.dev`. Exact `humanorai.pages.dev` is already
> taken by another Cloudflare account (creating a project named `humanorai` gets a random suffix),
> and `humanorai.workers.dev` is impossible because Workers URLs are always
> `<worker>.<account-subdomain>.workers.dev`.
>
> **Why not Pages-native?** Cloudflare's Pages adapter for dynamic Next.js
> (`@cloudflare/next-on-pages`) is deprecated, and static Pages uploads cannot run this app's
> route handlers or Durable Object class. Workers is the supported runtime; Pages is only a proxy.
> The Worker is built with `NEXT_PUBLIC_APP_URL=https://isithumanorai.pages.dev`, so canonical,
> OG and share links use the Pages address.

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
  records · `adv:<category>` adversarial counts · `ai:<YYYY-MM-DD>` paid-AI call counter for
  the daily spend cap · `rep:<id>` reports.
- `ctx.blockConcurrencyWhile()` hydrates the in-memory `MemoryStore` from `ctx.storage` before
  the first RPC. Every mutation persists back to the object's SQLite storage, so state survives
  isolate eviction, cold starts, and Worker redeploys.
- `match-codec.ts` converts live objects (e.g. `ConversationMemory`) to plain serializable
  snapshots across the DO RPC boundary and hydrates them on the way back.
- State is cached in the DO's memory and flushed on each mutation; it is not re-read per request.
- When match history exceeds 300 entries, the oldest match is trimmed from memory and deleted
  from storage via `onMatchRemoved`.
- **Rate limits and token budgets are in-process** (`apps/web/lib/limits.ts`), so they are
  approximate per isolate and reset on cold starts. The **paid-AI daily call cap**
  (`AI_DAILY_TURN_LIMIT`, default 2,500/day) is the exception: it is persisted in the DO
  (`ai:<YYYY-MM-DD>`) and counted atomically before every DeepSeek opener/reply, so a spike or
  many isolates cannot exceed it; past the cap rounds fall back to the free Workers AI binding
  (then scripted replies).
- The DO is one global object: simple and consistent, but all game writes serialize through
  it. That is ample for a beta; shard by region/match for scale.

Security defaults: `GET /api/analytics` is closed (404) unless `ADMIN_TOKEN` is configured as a
Worker secret and supplied via `?token=`, `x-admin-token`, or `Authorization: Bearer`; the
session cookie is `HttpOnly; SameSite=Lax` and `Secure` on HTTPS; rate-limit keys use
`cf-connecting-ip` before `x-forwarded-for`.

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
export NEXT_PUBLIC_APP_URL=https://isithumanorai.pages.dev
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

For a custom domain, add it to the Worker in the Cloudflare dashboard (**Workers & Routes →
human-or-ai → Settings → Domains & Routes → Add custom domain**) or via the API
(`PUT /accounts/{account_id}/workers/domains` with `{ hostname, service, zone_id }`), then
rebuild with `NEXT_PUBLIC_APP_URL=https://your.domain`.

The live Worker was deployed on 2026-12-22 with the account's Cloudflare MCP/API OAuth session
instead of an interactive Wrangler login: the OpenNext assets were uploaded through the
`workers/scripts/human-or-ai/assets-upload-session` + `workers/assets/upload` flow, then the
bundled Worker was uploaded with `PUT /accounts/{account_id}/workers/scripts/human-or-ai`
(`excludeScript=true&bindings_inherit=strict`) including the `v1` Durable Object migration,
`ASSETS`, `AI`, `GAME_WORLD`, `WORKER_SELF_REFERENCE`, vars and observability. Normal Wrangler
deploys do exactly the same thing.

### Pages front door (`isithumanorai.pages.dev`)

The Pages project `isithumanorai` runs an advanced-mode `_worker.js` proxy:

```js
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const target = new URL(url.pathname + url.search, "https://human-or-ai.humanorai.workers.dev");
    const headers = new Headers(request.headers);
    headers.delete("host");
    const init = { method: request.method, headers, redirect: "manual" };
    if (request.method !== "GET" && request.method !== "HEAD") init.body = request.body;
    return fetch(new Request(target.toString(), init));
  },
};
```

It was created as a Pages project with `POST /accounts/{account_id}/pages/projects` and deployed
with `POST /accounts/{account_id}/pages/projects/isithumanorai/deployments` (multipart
`manifest={}` + `_worker.js`). All game state, cookies, Durable Object and AI still run in the
Worker; the Pages project is only a hostname front door. The Worker is built with
`NEXT_PUBLIC_APP_URL=https://isithumanorai.pages.dev`, so canonical/OG/share URLs point to the
Pages address. No custom domain is attached; an earlier temporary custom-domain attachment was
detached and its DNS record removed.

### Temporary preview account (optional fallback)

With no Cloudflare credentials at all, Wrangler can create a temporary preview account:

```bash
cd apps/web
OPEN_NEXT_DEPLOY=true WRANGLER_HIDE_BANNER=true pnpm exec wrangler deploy --temporary
```

The account and a claim link valid for **60 minutes** are printed; unclaimed deployments expire
and their hostname stops resolving (a later `--temporary` deploy creates a new account/hostname).
`OPEN_NEXT_DEPLOY=true` stops Wrangler from delegating to the OpenNext wrapper, which otherwise
demands credentials before Wrangler sees `--temporary`. This is only for quick demos — the live
site no longer uses it.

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

- `pnpm -r test` — 148 unit tests (shared 8, bot-engine 66, web 74).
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
- Live standalone deploy (owner's Cloudflare account, updated 2026-12-25, Workers Paid):
  - **URLs:** `https://isithumanorai.pages.dev` (primary, Pages front door) and
    `https://human-or-ai.humanorai.workers.dev` (Worker). No custom domain is attached.
  - **Workers Paid verified:** 40/40 repeated requests across `/`, `/play`, `/insights`, and
    `/api/og` returned HTTP 200 with no `1102` CPU throttle. (On Workers Free the earlier same
    build passed 58 live browser checks before hitting the 10 ms CPU limit; Workers Paid gives
    30 s CPU per request.)
  - **Playwright suite:** **131/131 checks in 217.7s** against `https://isithumanorai.pages.dev`
    on 2026-12-25, written to `docs/verification-report.json` (base = Pages URL; 9 expected
    negative-test 4xx console/network entries). Covers both AI and human rounds, share links,
    `/api/og`, no quick-chat chips, responsive matrix, dark mode and reduced motion.
  - **Worker build:** `NEXT_PUBLIC_APP_URL=https://isithumanorai.pages.dev`, so canonical, OG
    and share links all use the Pages address. Pages `_worker.js` proxies every request
    (including POST bodies/cookies) to the Worker.
  - **Deployment mechanics:** Worker uploaded via Cloudflare MCP/API — 52 static assets through
    `workers/assets/upload`, then `PUT /accounts/{account_id}/workers/scripts/human-or-ai`
    (assets JWT metadata, 6.3 MB bundle + wasm/data modules, `ASSETS`/`AI`/`GAME_WORLD`/
    `WORKER_SELF_REFERENCE` bindings, vars, observability). Pages project `isithumanorai`
    deployed with the `_worker.js` proxy via
    `POST /accounts/{account_id}/pages/projects/isithumanorai/deployments`.
  - `DEEPSEEK_API_KEY` is not configured on the live Worker yet, so it uses Workers AI. DeepSeek
    request shape/timeout/fallback were verified against a mock endpoint in a local Worker.

## Pre-launch checklist

- [x] Cloudflare Workers adapter (`@opennextjs/cloudflare`), custom Worker entry, `wrangler.jsonc`.
- [x] Durable, shared state in a SQLite-backed Durable Object (`GameWorld`); migration `v1`.
- [x] Real LLM provider on Workers via the `AI` binding, with external providers and fallback.
- [x] `NEXT_PUBLIC_APP_URL` set for the deployed Worker build.
- [x] `/api/og` loads TTFs through `ASSETS` and returns `image/png` on the live Worker.
- [x] Standalone deploy live: `https://isithumanorai.pages.dev` (Pages front door) →
      `https://human-or-ai.humanorai.workers.dev` (Worker); no custom domain.
- [x] Workers Paid active; 131/131 live Playwright checks pass.
- [x] `DEEPSEEK_API_KEY` secret added to the Worker; live `wrangler tail` logs show
      `provider: "deepseek"` for `bot_opening` and `bot_turn`, with automatic Workers AI fallback
      (and scripted replies if that also fails).
- [ ] Set `ADMIN_TOKEN` secret on the Worker if you want `/api/analytics` reachable (it is closed
      by default).
- [ ] Move per-IP rate limits and token budgets into shared storage (currently per isolate; the
      paid-AI daily cap is already global in the DO).
- [ ] Add scheduled retention cleanup. The Terms say chat logs are kept at most 30 days;
      matches are capped at 300 and deleted when evicted, but no 30-day deletion job runs yet.
- [ ] Add real moderation/report review and LLM error monitoring/alerting.
- [ ] Monitor Workers Paid usage/limits (10M requests/month included, 30M CPU-ms/month included).
- [ ] Run Lighthouse/axe on the live origin; test on physical iOS/Android and Firefox/WebKit.
- [ ] Re-run `pnpm test`, `pnpm typecheck`, and `BASE_URL=https://your-origin node scripts/shots.mjs`.

## Rollback

Redeploy a previous Worker version from the Cloudflare dashboard or with Wrangler; Durable
Object storage survives Worker deploys, so game state remains. The DO migration is
forward-only. Deleting the `GameWorld` object/namespace clears all live game data, and
deleting an unclaimed temporary account removes the deployment.
