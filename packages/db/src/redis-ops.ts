import type Redis from "ioredis";

export const keys = {
  leaderboard: (scope: string) => `lb:${scope}`,
  weekly: (isoWeek: string) => `lb:weekly:${isoWeek}`,
  country: (code: string) => `lb:country:${code}`,
  queue: (mode: string) => `queue:${mode}`,
  rateLimit: (bucket: string, id: string) => `rl:${bucket}:${id}`,
  budget: (day: string) => `budget:tokens:${day}`,
  activeGame: (sessionId: string) => `active:${sessionId}`,
};

export async function bumpLeaderboard(redis: Redis, scope: string, member: string, score: number): Promise<void> {
  await redis.zadd(keys.leaderboard(scope), score, member);
}

export async function topLeaderboard(
  redis: Redis,
  scope: string,
  limit = 20,
): Promise<{ member: string; score: number }[]> {
  const flat = await redis.zrevrange(keys.leaderboard(scope), 0, limit - 1, "WITHSCORES");
  const out: { member: string; score: number }[] = [];
  for (let i = 0; i < flat.length; i += 2) out.push({ member: flat[i], score: Number(flat[i + 1]) });
  return out;
}

/** Fixed-window rate limit. Returns true when the request is allowed. */
export async function rateLimit(redis: Redis, bucket: string, id: string, limit: number, windowSec: number): Promise<boolean> {
  const key = keys.rateLimit(bucket, id);
  const count = await redis.incr(key);
  if (count === 1) await redis.expire(key, windowSec);
  return count <= limit;
}

export async function chargeTokenBudget(redis: Redis, tokens: number, dailyCap: number): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10);
  const key = keys.budget(day);
  const total = await redis.incrby(key, Math.max(0, Math.ceil(tokens)));
  if (total === Math.max(0, Math.ceil(tokens))) await redis.expire(key, 60 * 60 * 48);
  return total <= dailyCap;
}

export async function enqueue(redis: Redis, mode: string, sessionId: string): Promise<number> {
  await redis.rpush(keys.queue(mode), sessionId);
  return redis.llen(keys.queue(mode));
}

export async function dequeue(redis: Redis, mode: string): Promise<string | null> {
  return redis.lpop(keys.queue(mode));
}
