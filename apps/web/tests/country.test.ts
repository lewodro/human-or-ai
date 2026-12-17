import { describe, expect, it } from "vitest";
import { clientIp, countryFromHeaders, countryLabel } from "../lib/country";

describe("countryFromHeaders", () => {
  it("prefers the Vercel header, then Cloudflare", () => {
    const h = new Headers({ "x-vercel-ip-country": "gb", "cf-ipcountry": "DE" });
    expect(countryFromHeaders(h)).toBe("GB");
  });

  it("reads the Cloudflare country header", () => {
    expect(countryFromHeaders(new Headers({ "cf-ipcountry": "in" }))).toBe("IN");
  });

  it("rejects malformed values and Tor exit nodes", () => {
    expect(countryFromHeaders(new Headers({ "cf-ipcountry": "T1" }))).toBe("XX");
    expect(countryFromHeaders(new Headers({ "cf-ipcountry": "USA" }))).toBe("XX");
    expect(countryFromHeaders(new Headers())).toBe("XX");
  });
});

describe("countryLabel", () => {
  it("turns codes into readable names", () => {
    expect(countryLabel("GB")).toBe("United Kingdom");
    expect(countryLabel("US")).toBe("United States");
  });

  it("handles unknown locations", () => {
    expect(countryLabel("XX")).toBe("unknown");
    expect(countryLabel("")).toBe("unknown");
  });
});

describe("clientIp", () => {
  it("takes the first forwarded address", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }))).toBe("203.0.113.9");
  });

  it("falls back to x-real-ip and then local", () => {
    expect(clientIp(new Headers({ "x-real-ip": "198.51.100.4" }))).toBe("198.51.100.4");
    expect(clientIp(new Headers())).toBe("local");
  });
});
