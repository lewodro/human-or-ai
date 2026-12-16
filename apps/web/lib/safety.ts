const BLOCKED = [
  "nigg",
  "faggot",
  "retard",
  "kys",
  "kill yourself",
  "rape",
];

const URL_RE = /(https?:\/\/|www\.)\S+/gi;

export interface SafetyResult {
  ok: boolean;
  reason?: string;
  text: string;
}

export function checkMessage(raw: string): SafetyResult {
  const text = raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim();
  if (!text) return { ok: false, reason: "empty message", text };
  if (text.length > 280) return { ok: false, reason: "message too long (280 chars max)", text };
  const lower = text.toLowerCase();
  for (const word of BLOCKED) {
    if (lower.includes(word)) return { ok: false, reason: "message blocked by the abuse filter", text };
  }
  return { ok: true, text };
}

export function stripLinks(text: string): string {
  return text.replace(URL_RE, "[link removed]");
}
