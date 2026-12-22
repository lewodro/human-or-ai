import { cookies, headers } from "next/headers";
import { countryFromHeaders } from "./country";
import type { SessionState } from "./store";
import { getStore } from "./store-runtime";

const COOKIE = "hoa_sid";
const YEAR = 60 * 60 * 24 * 365;

/**
 * Anonymous session. Only call from Route Handlers / Server Actions,
 * because it may set a cookie.
 */
export async function getSession(): Promise<SessionState> {
  const jar = await cookies();
  let id = jar.get(COOKIE)?.value;
  if (!id) {
    id = crypto.randomUUID();
    jar.set(COOKIE, id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: YEAR });
  }
  const h = await headers();
  const store = await getStore();
  return store.getOrCreateSession(id, countryFromHeaders(h));
}
