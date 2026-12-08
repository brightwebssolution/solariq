import { describe, expect, it } from "vitest";
import { parseSiteOrigin } from "./site";

describe("parseSiteOrigin", () => {
  it.each([undefined, "", " \t"])("allows the site origin to be unset (%s)", (value) => {
    expect(parseSiteOrigin(value)).toBeUndefined();
  });

  it.each([
    [" https://solariq.example/ ", "https://solariq.example"],
    ["http://localhost:3000", "http://localhost:3000"],
    ["http://127.0.0.1:3100", "http://127.0.0.1:3100"],
    ["http://[::1]:3100", "http://[::1]:3100"],
  ])("normalizes %s", (value, expected) => {
    expect(parseSiteOrigin(value)).toBe(expected);
  });

  it.each([
    "solariq.example",
    "https:solariq.example",
    "https://example.test/documentation",
    "https://example.test/wrong/..",
    "https://example.test/?id=1",
    "https://example.test/#hash",
    "http://example.test",
    "https://user:secret@example.test",
  ])("rejects an invalid origin without echoing its value (%s)", (value) => {
    expect(() => parseSiteOrigin(value)).toThrowError(/^NEXT_PUBLIC_SITE_URL must/);
    expect(() => parseSiteOrigin(value)).not.toThrowError(value);
  });
});
