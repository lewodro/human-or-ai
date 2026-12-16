# Human or AI

A web game: chat with an anonymous stranger for 90 seconds, then bet on whether you were talking to a **human** or an **AI**. Global, weekly, and per-country leaderboards. Dark monospace "dev" aesthetic.

Repo: [github.com/lewodro/human-or-ai](https://github.com/lewodro/human-or-ai) (private)

---

## Status

| Phase | Scope | State |
| --- | --- | --- |
| **a** | Single-player vs bot, end-to-end | **Done** · play at `/play` |
| **b** | Human matchmaking over WebSocket | **Scaffolded** · `apps/ws` pairs humans, 5s bot fallback, relay, timer, votes |
| **c** | Leaderboard + share cards | **Done in-app** · `/leaderboard`, PNG share card on reveal |
| **d** | Quick mode (choice-based) | **Planned** · `mode` exists in schema/protocol, no UI yet |

The web client for phase (a) talks HTTP to Next.js route handlers. The WebSocket relay is a separate service for phase (b) and is not wired into the web client yet.

---

## Quickstart

Requirements: Node 20+, pnpm 9+.

```bash
pnpm install

# web app env (Next reads .env.local from apps/web)
cp .env.example apps/web/.env.local
# put your DEEPSEEK_API_KEY in apps/web/.env.local

pnpm dev          # http://localhost:3000
pnpm dev:ws       # optional: WebSocket relay on :8787
```

Without a DeepSeek key the bot engine falls back to deterministic canned replies, so the game still runs offline. With `LLM_PROVIDER=ollama` it talks to a local Ollama instead.

Postgres/Redis are optional in this phase. If you want them:

```bash
docker compose up -d postgres redis
pnpm db:migrate
```

The in-memory store works with zero infrastructure; data resets when the dev server restarts.

### Environment

All variables are listed in `.env.example`. The important ones:

| Variable | Default | Purpose |
| --- | --- | --- |
| `LLM_PROVIDER` | `deepseek` if a key exists, else `canned` | `deepseek` \| `ollama` \| `canned` |
| `DEEPSEEK_API_KEY` | — | server-side only, never sent to the browser |
| `DEEPSEEK_MODEL` | `deepseek-chat` | swappable model id |
| `OLLAMA_BASE_URL` / `OLLAMA_MODEL` | `localhost:11434` / `llama3.1` | local models |
| `LLM_TIMEOUT_MS` / `LLM_MAX_TOKENS` | `8000` / `140` | per-reply guardrails |
| `DAILY_TOKEN_BUDGET` | `2000000` | global daily token cap |
| `DAILY_TOKEN_BUDGET_PER_IP` | `200000` | per-IP daily token cap |
| `DATABASE_URL` / `REDIS_URL` | — | optional infra |
| `ADMIN_TOKEN` | — | gates the analytics dashboard when set |
| `SEED_DEMO` | dev only | seeds demo leaderboard rows |

When using the example env, the analytics dashboard is at `/admin/analytics?token=dev-admin`. With no `ADMIN_TOKEN` set it is open (dev convenience).

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["Next.js UI<br/>play · vote · reveal · leaderboard"]
  end

  subgraph Web["apps/web · Next.js App Router"]
    API["Route handlers<br/>/api/game/* · /api/leaderboard · /api/report"]
    ENG["Bot engine<br/>persona · prompt · humanizer · latency"]
    STORE[("Match store<br/>in-memory (Postgres adapter scaffolded)")]
    ANA["Analytics aggregator"]
  end

  subgraph Relay["apps/ws · WebSocket relay"]
    MM["Matchmaker queue"]
    ROOM["Chat relay + 90s timers + votes"]
  end

  subgraph Providers["LLM provider interface (server only)"]
    DS["DeepSeek API"]
    OL["Ollama"]
    CN["Canned fallback"]
  end

  PG[("Postgres<br/>users · games · messages · personas · votes")]
  RD[("Redis<br/>queue · leaderboards · rate limits")]

  UI -->|"HTTP"| API
  UI <-.->|"WebSocket (phase b)"| MM
  API --> ENG
  ENG --> DS
  ENG --> OL
  ENG --> CN
  API --> STORE
  STORE -.->|"optional"| PG
  ANA --> STORE
  MM --> ROOM
  MM -.->|"queue"| RD
  ROOM -.->|"persist"| PG
  API -.->|"rate limit · budget"| RD
```

**Trust boundary:** the browser never calls an LLM and never receives persona details, difficulty, or the partner's true nature before the vote. The reveal is computed server-side.

### Request flow (phase a)

1. `POST /api/game/start` → creates a seeded persona, a 90s match, and a scripted opening line with a latency plan.
2. `POST /api/game/[id]/message` → safety filter, rate limit, token budget, LLM completion, humanizer, latency plan. Returns only `{ text, latency }` per message.
3. `POST /api/game/[id]/vote` → scores the guess, updates Elo (player vs persona), records analytics, returns the reveal + tells + share text.
4. `GET /api/leaderboard?scope=global|weekly|country` → ranked entries from the active store.

---

## Data model

Full DDL: [`packages/db/schema.sql`](packages/db/schema.sql).

```mermaid
erDiagram
  users ||--o{ sessions : has
  users ||--o{ games : plays
  users ||--o{ votes : casts
  users ||--o{ reports : files
  personas ||--o{ games : "appears in"
  games ||--o{ messages : contains
  games ||--o{ votes : "resolved by"
  games ||--o{ reports : "reported from"
  games ||--o{ analytics_events : emits

  users {
    uuid id PK
    text handle
    char2 country
    int rating
    int games
    int wins
    int streak
    int weekly_points
    bool shadow_banned
  }
  personas {
    text id PK
    text profile_key
    text archetype
    text difficulty
    int rating
    int games
    int wins
    jsonb meta
  }
  games {
    uuid id PK
    uuid player_id FK
    text persona_id FK
    text partner_kind
    text difficulty
    text mode
    char2 country
    timestamptz started_at
    timestamptz ended_at
    text player_guess
    int confidence
    bool correct
    int points
    int rating_delta
  }
  messages {
    uuid id PK
    uuid game_id FK
    text side
    text text
    jsonb meta
    timestamptz created_at
  }
  votes {
    uuid id PK
    uuid game_id FK
    uuid player_id FK
    text guess
    int confidence
    text truth
    bool correct
    int points
    int rating_delta
    int detection_ms
    jsonb tells
  }
  reports {
    uuid id PK
    uuid game_id FK
    text reason
    bool resolved
  }
  analytics_events {
    bigint id PK
    text name
    uuid game_id
    text persona_id
    jsonb payload
  }
```

Analytics views `persona_performance` and `tell_performance` are created in the same schema file.

---

## Project structure

```
human-or-ai/
├── apps/
│   ├── web/                     # Next.js 15 App Router + Tailwind
│   │   ├── app/
│   │   │   ├── page.tsx         # landing
│   │   │   ├── play/            # game screen
│   │   │   ├── leaderboard/     # global / weekly / country
│   │   │   ├── admin/analytics/ # tuning dashboard
│   │   │   ├── terms/           # safety + AI disclosure
│   │   │   └── api/             # game, vote, leaderboard, report, analytics
│   │   ├── components/          # GameClient, ShareCard, LeaderboardTabs, …
│   │   └── lib/                 # store, session, engine, limits, safety, share
│   └── ws/                      # WebSocket relay (phase b scaffold)
├── packages/
│   ├── shared/                  # types, scoring/Elo, WS protocol
│   ├── bot-engine/              # persona, prompt, humanizer, latency, providers
│   └── db/                      # Postgres schema, clients, Redis helpers
├── docs/
│   ├── bot-engine.md
│   └── phases.md
├── docker-compose.yml           # postgres + redis
└── .env.example
```

---

## The bot engine

`@hoa/bot-engine` is provider-agnostic and runs only on the server.

1. **Persona generator** (`src/persona.ts`) — seeded per match: archetype (including deliberately dull `low-effort` and `guarded` people), age, country, job, hobbies, mood, texting style, WPM, typo rate, slang, and 3–5 consistent life facts. Same seed ⇒ same persona.
2. **Prompt** (`src/prompt.ts`) — persona + facts + memory + strict texting rules, plus in-character guidance when the player probes for AI.
3. **Humanizer** (`src/humanizer.ts`) — post-processes every completion: strips markdown/lists/code, caps words, enforces lowercase/punctuation habits, injects slang, applies persona-specific typos and rare `*corrections`, adds emoji at the persona's rate, sometimes splits into two messages. Any AI self-reference is discarded and replaced with an in-character fallback.
4. **Latency model** (`src/latency.ts`) — reading time + thinking time + chars/WPM with jitter, start/stop typing segments, mid-message pauses, occasional distraction. Easy personas are fast and smooth; hard ones pause and retype.
5. **Memory** (`src/memory.ts`) — the conversation + facts are replayed into each prompt so the persona stays consistent and can refer back.
6. **Adversarial handling** (`src/adversarial.ts`) — detects instruction injection, identity probes, math, code, spam, and non-English; responds in character, never confesses, and logs the attempt for analytics.
7. **Difficulty** (`src/difficulty.ts`) — `easy` for struggling players, `hard` after sustained accuracy, `medium` by default, targeting a 55–65% win rate.
8. **Providers** (`src/providers/`) — `LlmProvider` interface; DeepSeek (OpenAI-compatible), Ollama, deterministic canned fallback, plus caching and timeout fallback wrappers.

Details and prompt outline: [`docs/bot-engine.md`](docs/bot-engine.md).

---

## Scoring

```
confidence c ∈ [0.5, 1.0]           # slider 50–100
streak multiplier m = 1 + 0.1 × min(streak, 5)

correct: +100 × c × m
wrong:   −50  × c × m
```

Elo is zero-sum between the player and the persona profile (`archetype:difficulty`), so hard personas rise when they fool people:

```
expected = 1 / (1 + 10^((opponent − player) / 400))
delta    = round(K × (actual − expected)),  K = 32
```

## Anti-cheat & abuse

- Fixed-window rate limits per IP on start, messages, reports.
- One active match per session; starting a new round abandons the old one.
- Global and per-IP daily token budgets.
- Shadow-ban heuristic for repeated sub-1.5s high-confidence votes; excluded from leaderboards.
- Profanity filter, link stripping, report button, 280-char cap.
- 18+ gate, Terms with explicit AI disclosure.
- 30-day chat retention job (`pnpm db:retention`).

## Analytics

`/admin/analytics` (and `GET /api/analytics`) shows: overall accuracy, average detection time, fooled rate and Elo per persona, tell effectiveness (how often a tell leads to an "AI" guess vs its base rate), adversarial attempts by category, and accuracy by difficulty tier.

---

## Tests

```bash
pnpm -r test       # 32 tests: scoring/Elo, persona determinism, humanizer, latency, adversarial, engine
pnpm -r typecheck  # all 5 workspaces
pnpm build         # production build of the web app
```

Current coverage focuses on the risky parts: humanizer output never leaks AI language or markdown, length caps, typo/split application, latency segment invariants, adversarial detection, difficulty adaptation, Elo zero-sum, and persona determinism.

## Known limitations

- The web app's store is in-memory (process-local). The Postgres schema and Redis helpers are scaffolded but not wired into every route yet.
- Weekly points reset in memory by ISO week; production should use Redis sorted sets.
- The WebSocket relay is not yet used by the web client; phase (a) is HTTP-based single-player.
- Quick mode is designed but not implemented.
- Only anonymous cookie sessions; no login yet.
- Profanity list is intentionally small and should be replaced with a proper moderation service.

See [`docs/phases.md`](docs/phases.md) for what comes next.
