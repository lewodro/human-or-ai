export function countryFromHeaders(headers: Headers): string {
  const raw =
    headers.get("x-vercel-ip-country") ??
    headers.get("cf-ipcountry") ??
    headers.get("x-country") ??
    "";
  const code = raw.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(code) && code !== "T1" ? code : "XX";
}

export function countryLabel(code: string): string {
  if (!code || code === "XX") return "unknown";
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** True when the incoming request reached us over HTTPS (proxy-aware, safe on localhost). */
export function isSecureRequest(headers: Headers): boolean {
  const proto = headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (proto) return proto === "https";
  const visitor = headers.get("cf-visitor");
  if (visitor) {
    try {
      return (JSON.parse(visitor) as { scheme?: unknown }).scheme === "https";
    } catch {
      return false;
    }
  }
  return false;
}

export function clientIp(headers: Headers): string {
  // Cloudflare Workers sets the real client IP here; x-forwarded-for can be absent or spoofed.
  const cf = headers.get("cf-connecting-ip")?.trim();
  if (cf) return cf;
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return headers.get("x-real-ip") ?? "local";
}
