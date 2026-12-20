# Deployment notes

Target public URL: **https://humanorai.pages.dev**

> **Status:** the web app has been verified as a standard Next.js production build
> (`next build` + `next start`) and exercised end-to-end in Chrome against that build.
> Nothing in this repository has been deployed to Cloudflare or anywhere else yet, and
> the repository does not currently contain a Cloudflare adapter or `wrangler` config.

## What is in the repo today

- Next.js 15 App Router app in `apps/web`, with server route handlers under
  `apps/web/app/api/*` (game start/message/vote/state/typing, match queue,
  leaderboard, analytics, report).
- Human-vs-human matchmaking over HTTP in the same app: `/api/match/queue` pairs two
  waiting players immediately and falls back to an AI partner after 4 seconds.
- 60-second rounds for both human and AI matches.
- Stateless shareable result pages at `/r?…` (the round is encoded in the URL, no store
  lookup) and dynamic 1200×630 OG cards at `/api/og?…` rendered by `next/og` from the
  TTFs in `apps/web/assets/fonts/` (included in the server trace via
  `outputFileTracingIncludes` in `next.config.ts`). Shared links keep working across
  restarts, redeploys and instances.
- An in-memory store (`apps/web/lib/store.ts`) and in-memory rate/token buckets
  (`apps/web/lib/limits.ts`). State — including the human queue — is process-local and
  resets on restart.
- A separate WebSocket relay scaffold in `apps/ws` (60-second rounds, 4-second bot
  fallback). The web client does **not** connect to it; it uses the HTTP queue above.
- Postgres schema and Redis helpers in `packages/db`, scaffolded but not wired into
  the HTTP routes.

Because the game depends on server route handlers and shared server-side state, it
**cannot** be deployed as a static site (`next export` / plain Pages assets).

## Option A — Node host (fastest path to a working launch)

Any host that runs a long-lived Node server works: a VM, Fly.io, Railway, Render,
a container platform, or Vercel's Node runtime.

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm start            # next start on :3000
```

Set at minimum:

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | `https://humanorai.pages.dev` (the real public origin) |
| `LLM_PROVIDER` | e.g. `deepseek`, `openai`, `openrouter`, `groq`, `openai-compatible`, or `ollama` (see below) |
| provider key | `DEEPSEEK_API_KEY`, `OPENAI_API_KEY`, `OPENROUTER_API_KEY`, `GROQ_API_KEY`, or `LLM_API_KEY` + `LLM_BASE_URL` + `LLM_MODEL` — server-side only |
| `SEED_DEMO` | `false` in production |

The AI partner is a real LLM driven by the persona prompt and conversation memory. The
provider is auto-detected from whichever key is set; with no key (or `LLM_PROVIDER=canned`)
the engine uses its built-in persona-aware scripted fallback, so the game still works as a
zero-key demo. See [`.env.example`](../.env.example) and [`bot-engine.md`](bot-engine.md).

Caveats:

- The in-memory store means leaderboards, sessions, the human queue, and active matches
  disappear on restart and are not shared between instances. Run **one** instance until a
  durable store is wired in, or accept resets.
- Two humans can only be paired when their join requests reach the **same** instance.
  With multiple instances you need a shared queue (Redis) first.
- If you run more than one instance, rate limits and token budgets are per process.

## Option B — Cloudflare (the `humanorai.pages.dev` target)

There are two distinct Cloudflare paths, and they are not interchangeable:

1. **Cloudflare Workers + OpenNext** (`@opennextjs/cloudflare`). This is the current
   supported way to run a full Next.js app on Cloudflare. It produces a Worker, not a
   static Pages upload, and normally serves from `*.workers.dev` or a custom domain.
   It requires adding the adapter, a `wrangler` config, and a build/deploy script.
2. **Cloudflare Pages + `@cloudflare/next-on-pages`**. This targets a Pages project
   (and therefore a `*.pages.dev` hostname), but every dynamic route must run on the
   Edge runtime. This repo's route handlers have not been audited or converted for
   that constraint.

Either path also needs a **durable, shared state layer**. The current in-memory store
is per isolate: two requests can land on different isolates and see different matches
or leaderboards, and two waiting humans would never meet. Before a public launch on
Cloudflare, replace it with one of:

- Durable Objects (match + queue + rate-limit state), or
- KV / D1 for sessions and leaderboards plus a queue or Durable Object for active
  matches and the human matchmaking queue, or
- the existing Postgres + Redis adapters, hosted externally (for example Neon +
  Upstash) and wired into the route handlers.

Do not point `humanorai.pages.dev` at this build until that work is done and the
deployment has been tested on the real host. No adapter was added in this pass because
an untested Cloudflare config would be worse than an explicit, honest gap.

## Pre-launch checklist

- [ ] Choose the host and confirm the adapter/runtime is supported.
- [ ] Wire a durable store for sessions, matches, votes, weekly points, rate limits, and
      the human matchmaking queue.
- [ ] Set `NEXT_PUBLIC_APP_URL` to the production origin **before building**: it is the
      canonical base for `/r` metadata, canonical URLs and server-side share links. The
      browser uses the current origin automatically, and `/api/og` prints the request host,
      so X cards resolve to the right domain only when this is correct.
- [ ] Smoke-test a share link on the deployed origin: open `/r?t=ai&g=human&c=90&pl=hello`,
      confirm `/api/og?...` returns `image/png` (not the `/og.png` redirect) and that X's
      card validator sees `summary_large_image` with the dynamic image. If the card shows the
      static `/og.png`, the font assets were not traced into the deployment.
- [ ] Set the LLM provider key(s), verify the provider is reachable from the host, and keep
      `SEED_DEMO=false`.
- [ ] Confirm the 18+ gate, terms, report flow, and moderation list are appropriate for
      the audience you are launching to.
- [ ] Add error monitoring and a server-side log for failed LLM calls.
- [ ] Re-run `pnpm test`, `pnpm typecheck`, `pnpm build`, and
      `BASE_URL=https://your-origin node scripts/shots.mjs` against production.
- [ ] Run Lighthouse on the deployed origin (not run in this pass).
- [ ] Test on a real iPhone and a real Android device, including Safari.

## Rollback

The app is stateless apart from the store. For a Node host, redeploy the previous
build; for Cloudflare, roll back the Worker/Pages deployment in the dashboard. Because
the current store is in memory, a restart also clears all game data.
