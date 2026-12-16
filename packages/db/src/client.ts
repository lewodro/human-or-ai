import postgres from "postgres";
import Redis from "ioredis";

export function createDb(url: string | undefined = process.env.DATABASE_URL) {
  if (!url) return null;
  return postgres(url, { max: 10, onnotice: () => {} });
}

export function createRedis(url: string | undefined = process.env.REDIS_URL): Redis | null {
  if (!url) return null;
  return new Redis(url, { lazyConnect: true, maxRetriesPerRequest: 2 });
}

export type Db = NonNullable<ReturnType<typeof createDb>>;
