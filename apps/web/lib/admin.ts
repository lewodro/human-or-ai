/** Constant-time comparison for admin tokens (no early exit on content mismatch). */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Analytics is closed unless ADMIN_TOKEN is configured. A missing token must never mean
 * "public": the snapshot includes aggregate game data, persona stats and reports.
 */
export function adminAuthorized(configured: string | undefined, provided: string | null | undefined): boolean {
  const token = configured?.trim();
  if (!token || !provided) return false;
  return safeEqual(provided.trim(), token);
}

/** Reads the admin token from ?token=, x-admin-token, or Authorization: Bearer. */
export function providedAdminToken(request: Request): string | null {
  const url = new URL(request.url);
  const query = url.searchParams.get("token");
  if (query) return query;
  const header = request.headers.get("x-admin-token");
  if (header) return header;
  const auth = request.headers.get("authorization");
  if (auth?.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim() || null;
  return null;
}
