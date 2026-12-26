import { describe, expect, it } from "vitest";
import { adminAuthorized, providedAdminToken, safeEqual } from "../lib/admin";

describe("admin gating", () => {
  it("is closed by default when no ADMIN_TOKEN is configured", () => {
    expect(adminAuthorized(undefined, "anything")).toBe(false);
    expect(adminAuthorized("", "")).toBe(false);
    expect(adminAuthorized("   ", "   ")).toBe(false);
    expect(adminAuthorized(undefined, null)).toBe(false);
  });

  it("only accepts the exact configured token", () => {
    expect(adminAuthorized("s3cret-token", "s3cret-token")).toBe(true);
    expect(adminAuthorized("s3cret-token", "s3cret-tokeN")).toBe(false);
    expect(adminAuthorized("s3cret-token", "short")).toBe(false);
    expect(adminAuthorized("s3cret-token", null)).toBe(false);
  });

  it("compares equal strings safely", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
    expect(safeEqual("", "")).toBe(true);
  });

  it("reads the token from query, x-admin-token or Bearer auth", () => {
    expect(providedAdminToken(new Request("https://x.test/api/analytics?token=abc"))).toBe("abc");
    expect(providedAdminToken(new Request("https://x.test/api/analytics", { headers: { "x-admin-token": "hdr" } }))).toBe("hdr");
    expect(providedAdminToken(new Request("https://x.test/api/analytics", { headers: { authorization: "Bearer b3ar" } }))).toBe("b3ar");
    expect(providedAdminToken(new Request("https://x.test/api/analytics"))).toBeNull();
    expect(providedAdminToken(new Request("https://x.test/api/analytics", { headers: { authorization: "Basic abc" } }))).toBeNull();
  });
});
