import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { allowed } from "@/lib/limits";
import { clientIp } from "@/lib/country";
import { getSession } from "@/lib/session";
import { getStore } from "@/lib/store-runtime";

export const dynamic = "force-dynamic";

const REASONS = new Set(["harassment", "sexual", "spam", "hate", "other"]);

export async function POST(request: Request): Promise<NextResponse> {
  const h = await headers();
  if (!allowed(`report:${clientIp(h)}`, 10, 60_000)) {
    return NextResponse.json({ error: "slow down" }, { status: 429 });
  }
  await getSession();

  let body: { matchId?: unknown; reason?: unknown; details?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const reason = typeof body.reason === "string" ? body.reason : "";
  if (!REASONS.has(reason)) {
    return NextResponse.json({ error: "invalid reason" }, { status: 422 });
  }
  const matchId = typeof body.matchId === "string" ? body.matchId.slice(0, 80) : undefined;
  const details = typeof body.details === "string" ? body.details.slice(0, 500) : undefined;

  const store = await getStore();
  const report = await store.addReport({ matchId, reason, details });
  await store.recordEvent("report_created", { matchId, payload: { reason } });
  return NextResponse.json({ ok: true, id: report.id });
}
