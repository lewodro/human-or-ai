const buckets = new Map<string, number[]>();
const dailyTokens = new Map<string, number>();

function day(): string {
  return new Date().toISOString().slice(0, 10);
}

/** In-memory fixed-window limiter. Swap for Redis (see @hoa/db) when scaled out. */
export function allowed(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((at) => now - at < windowMs);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    return false;
  }
  hits.push(now);
  buckets.set(key, hits);
  return true;
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4) + 120;
}

export function chargeTokens(key: string, tokens: number): boolean {
  const cap = Number(process.env.DAILY_TOKEN_BUDGET ?? 2_000_000);
  const perIpCap = Number(process.env.DAILY_TOKEN_BUDGET_PER_IP ?? 200_000);
  const dayKey = day();
  const globalSpent = dailyTokens.get(dayKey) ?? 0;
  const mapKey = `${dayKey}:${key}`;
  const spent = dailyTokens.get(mapKey) ?? 0;

  if (globalSpent + tokens > cap) return false;
  if (spent + tokens > perIpCap) return false;

  dailyTokens.set(dayKey, globalSpent + tokens);
  dailyTokens.set(mapKey, spent + tokens);
  return true;
}
