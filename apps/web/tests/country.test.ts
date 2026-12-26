import { describe, expect, it } from "vitest";
import { clientIp, countryFromHeaders, countryLabel, isSecureRequest } from "../lib/country";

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
  it("prefers Cloudflare's cf-connecting-ip header", () => {
    expect(
      clientIp(new Headers({ "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.1, 10.0.0.1" })),
    ).toBe("203.0.113.7");
  });

  it("takes the first forwarded address", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }))).toBe("203.0.113.9");
  });

  it("falls back to x-real-ip and then local", () => {
    expect(clientIp(new Headers({ "x-real-ip": "198.51.100.4" }))).toBe("198.51.100.4");
    expect(clientIp(new Headers())).toBe("local");
  });
});

describe("isSecureRequest", () => {
  it("detects HTTPS from the forwarded proto and Cloudflare visitor header", () => {
    expect(isSecureRequest(new Headers({ "x-forwarded-proto": "https" }))).toBe(true);
    expect(isSecureRequest(new Headers({ "x-forwarded-proto": "https, http" }))).toBe(true);
    expect(isSecureRequest(new Headers({ "cf-visitor": '{"scheme":"https"}' }))).toBe(true);
  });

  it("is false for plain HTTP, malformed visitor headers and localhost", () => {
    expect(isSecureRequest(new Headers({ "x-forwarded-proto": "http" }))).toBe(false);
    expect(isSecureRequest(new Headers({ "cf-visitor": "not-json" }))).toBe(false);
    expect(isSecureRequest(new Headers())).toBe(false);
  });
});
