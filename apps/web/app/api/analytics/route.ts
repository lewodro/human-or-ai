import { NextResponse } from "next/server";
import { adminAuthorized, providedAdminToken } from "@/lib/admin";
import { getStore } from "@/lib/store-runtime";

export const dynamic = "force-dynamic";

/** Reads ADMIN_TOKEN from the Worker env (secrets) or process.env, like the provider keys. */
async function configuredAdminToken(): Promise<string | undefined> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const env = getCloudflareContext().env as Record<string, unknown> | undefined;
    if (typeof env?.ADMIN_TOKEN === "string" && env.ADMIN_TOKEN.trim()) return env.ADMIN_TOKEN;
  } catch {
    // Local / Node runtime: fall through to process.env.
  }
  return process.env.ADMIN_TOKEN;
}

export async function GET(request: Request): Promise<NextResponse> {
  // Closed unless ADMIN_TOKEN is configured and matches — never open by default.
  const token = await configuredAdminToken();
  if (!token?.trim()) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (!adminAuthorized(token, providedAdminToken(request))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const store = await getStore();
  return NextResponse.json(await store.analytics());
}
