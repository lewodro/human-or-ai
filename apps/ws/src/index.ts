import { randomInt, randomUUID } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import type { ClientToServer, Difficulty, Persona, ServerToClient } from "@hoa/shared";
import {
  BotEngine,
  ConversationMemory,
  Rng,
  createPersona,
  providerFromEnv,
} from "@hoa/bot-engine";

/**
 * Phase (b) matchmaking relay.
 *
 * - Two waiting humans are paired immediately.
 * - A lone waiter falls back to a bot after 5s.
 * - Everyone gets the same wire shape, so the client cannot tell them apart.
 *
 * The queue is in-memory per process. For multi-instance deploys, swap it for
 * the Redis queue helpers in @hoa/db (enqueue/dequeue) and run one matcher.
 */

const PORT = Number(process.env.WS_PORT ?? 8787);
const ROUND_MS = 90_000;
const BOT_FALLBACK_MS = 5_000;

interface Client {
  id: string;
  handle: string;
  ws: WebSocket;
  matchId?: string;
  queuedAt?: number;
  fallbackTimer?: NodeJS.Timeout;
  hits: number[];
}

interface BotState {
  persona: Persona;
  memory: ConversationMemory;
  difficulty: Difficulty;
  seed: number;
}

interface Match {
  id: string;
  clients: Client[];
  bot?: BotState;
  startedAt: number;
  endsAt: number;
  timer?: NodeJS.Timeout;
  votes: Map<string, "human" | "ai">;
  ended: boolean;
}

const clients = new Map<WebSocket, Client>();
const matches = new Map<string, Match>();
const queue: Client[] = [];

const engine = new BotEngine({
  provider: providerFromEnv(),
  maxTokens: Number(process.env.LLM_MAX_TOKENS ?? 140),
  timeoutMs: Number(process.env.LLM_TIMEOUT_MS ?? 8000),
});

function send(client: Client, message: ServerToClient): void {
  if (client.ws.readyState === WebSocket.OPEN) client.ws.send(JSON.stringify(message));
}

function fail(client: Client, code: string, message: string): void {
  send(client, { type: "error", code, message });
}

function matchFor(client: Client): Match | undefined {
  return client.matchId ? matches.get(client.matchId) : undefined;
}

function rateLimited(client: Client): boolean {
  const now = Date.now();
  client.hits = client.hits.filter((at) => now - at < 60_000);
  if (client.hits.length >= 40) return true;
  client.hits.push(now);
  return false;
}

function clearFallback(client: Client): void {
  if (client.fallbackTimer) clearTimeout(client.fallbackTimer);
  client.fallbackTimer = undefined;
}

function removeFromQueue(client: Client): void {
  const index = queue.indexOf(client);
  if (index >= 0) queue.splice(index, 1);
  client.queuedAt = undefined;
  clearFallback(client);
}

function tryPair(): void {
  while (queue.length >= 2) {
    const a = queue.shift();
    const b = queue.shift();
    if (!a || !b) return;
    a.queuedAt = undefined;
    b.queuedAt = undefined;
    clearFallback(a);
    clearFallback(b);
    startHumanMatch(a, b);
  }
}

function createMatchBase(clients: Client[]): Match {
  const startedAt = Date.now();
  const match: Match = {
    id: `ws_${randomUUID()}`,
    clients,
    startedAt,
    endsAt: startedAt + ROUND_MS,
    votes: new Map(),
    ended: false,
  };
  match.timer = setTimeout(() => endMatch(match, "expired"), ROUND_MS);
  matches.set(match.id, match);
  for (const client of clients) {
    client.matchId = match.id;
    send(client, {
      type: "match:found",
      matchId: match.id,
      startsAt: match.startedAt,
      endsAt: match.endsAt,
      durationMs: ROUND_MS,
    });
  }
  return match;
}

function startHumanMatch(a: Client, b: Client): Match {
  return createMatchBase([a, b]);
}

function startBotMatch(client: Client): void {
  const difficulty: Difficulty = "medium";
  const seed = randomInt(0, 2 ** 31 - 1);
  const persona = createPersona({ seed, difficulty });
  const memory = new ConversationMemory(persona.facts);
  const match = createMatchBase([client]);
  match.bot = { persona, memory, difficulty, seed };

  void engine
    .opening({ persona, difficulty, rng: new Rng(seed), memory })
    .then((turn) => send(client, { type: "chat:turn", messages: turn.messages }))
    .catch(() => fail(client, "bot_error", "the stranger went quiet"));
}

function endMatch(match: Match, reason: "expired" | "voted" | "partner_left"): void {
  if (match.ended) return;
  match.ended = true;
  if (match.timer) clearTimeout(match.timer);
  for (const client of match.clients) {
    client.matchId = undefined;
    send(client, { type: "match:expired", matchId: match.id });
    if (reason === "partner_left") fail(client, "partner_left", "the stranger disconnected");
  }
  matches.delete(match.id);
}

async function handleMessage(client: Client, raw: string): Promise<void> {
  if (rateLimited(client)) {
    fail(client, "rate_limited", "slow down");
    return;
  }

  let message: ClientToServer;
  try {
    message = JSON.parse(raw) as ClientToServer;
  } catch {
    fail(client, "bad_json", "invalid message");
    return;
  }

  switch (message.type) {
    case "queue:join": {
      if (client.matchId || client.queuedAt) return;
      client.queuedAt = Date.now();
      queue.push(client);
      send(client, { type: "queue:status", position: queue.length, since: client.queuedAt });
      tryPair();
      if (client.queuedAt) {
        client.fallbackTimer = setTimeout(() => {
          if (!client.queuedAt) return;
          removeFromQueue(client);
          startBotMatch(client);
        }, BOT_FALLBACK_MS);
      }
      return;
    }

    case "queue:leave": {
      removeFromQueue(client);
      return;
    }

    case "chat:send": {
      const match = matchFor(client);
      if (!match || match.id !== message.matchId) return;
      const text = String(message.text ?? "").slice(0, 280).trim();
      if (!text) return;
      if (Date.now() >= match.endsAt) {
        send(client, { type: "match:expired", matchId: match.id });
        return;
      }
      if (match.bot) {
        const bot = match.bot;
        const turn = await engine.respond({
          persona: bot.persona,
          memory: bot.memory,
          playerText: text,
          difficulty: bot.difficulty,
          rng: new Rng(bot.seed + bot.memory.all().length * 7919),
        });
        send(client, { type: "chat:turn", messages: turn.messages });
      } else {
        for (const other of match.clients) {
          if (other === client) continue;
          send(other, {
            type: "chat:message",
            message: {
              id: randomUUID(),
              matchId: match.id,
              side: "partner",
              text,
              at: Date.now(),
            },
          });
        }
      }
      return;
    }

    case "chat:typing": {
      const match = matchFor(client);
      if (!match || match.bot) return;
      for (const other of match.clients) {
        if (other === client) continue;
        send(other, { type: "chat:typing", side: "partner", typing: Boolean(message.typing) });
      }
      return;
    }

    case "vote": {
      const match = matchFor(client);
      if (!match || match.votes.has(client.id)) return;
      const guess = message.guess === "ai" ? "ai" : "human";
      match.votes.set(client.id, guess);
      const truth = match.bot ? "bot" : "human";
      send(client, { type: "match:reveal", matchId: match.id, truth });
      if (match.votes.size >= match.clients.length) endMatch(match, "voted");
      return;
    }

    case "report": {
      // TODO: persist to the reports table and page the on-call channel.
      console.warn("[report]", { from: client.handle, matchId: message.matchId, reason: message.reason });
      return;
    }

    default:
      fail(client, "unknown_message", "unknown message type");
  }
}

const wss = new WebSocketServer({ port: PORT });

wss.on("connection", (ws) => {
  const client: Client = {
    id: randomUUID(),
    handle: `anon-${randomInt(1000, 9999)}`,
    ws,
    hits: [],
  };
  clients.set(ws, client);
  send(client, { type: "hello", sessionId: client.id, handle: client.handle });

  ws.on("message", (data) => {
    void handleMessage(client, data.toString()).catch((err: unknown) => {
      console.error("[ws] handler failed", err);
      fail(client, "internal", "something broke");
    });
  });

  ws.on("close", () => {
    removeFromQueue(client);
    const match = matchFor(client);
    if (match) {
      if (match.bot) {
        endMatch(match, "expired");
      } else {
        endMatch(match, "partner_left");
      }
    }
    clients.delete(ws);
  });
});

console.log(`[ws] listening on :${PORT} · ${clients.size} clients`);

function shutdown(): void {
  for (const match of matches.values()) {
    if (match.timer) clearTimeout(match.timer);
  }
  wss.close(() => process.exit(0));
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
