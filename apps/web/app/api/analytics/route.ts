import { NextResponse } from "next/server";
import { getStore } from "@/lib/store-runtime";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  const token = process.env.ADMIN_TOKEN;
  if (token) {
    const provided = new URL(request.url).searchParams.get("token");
    if (provided !== token) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }
  }
  const store = await getStore();
  return NextResponse.json(await store.analytics());
}
