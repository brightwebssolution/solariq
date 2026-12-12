import { describe, expect, it } from "vitest";
import { readAuthConfig } from "./config";
import {
  accountLink,
  canDeleteAccount,
  emailInput,
  loginPassword,
  newPassword,
  providerCallbackCode,
  resumeDestination,
  returnPath,
  sameOrigin,
  validProofCode,
} from "./policy";

describe("account request boundaries", () => {
  it("accepts only public calculator or account destinations", () => {
    const runtime = "/battery-runtime-calculator";
    expect(accountLink("/login", runtime)).toBe("/login?next=%2Fbattery-runtime-calculator");
    expect(resumeDestination(runtime)).toBe(runtime + "?resume=1");
    for (const value of [
      "https://elsewhere.example",
      "//elsewhere.example",
      "/\\elsewhere.example",
      "/%2f/",
      "/login",
      "/compare#config=secret",
      "/compare?resume=1",
      ["/"],
    ]) {
      expect(returnPath(value)).toBe("/account");
    }
  });

  it("requires the exact configured mutation origin", () => {
    const origin = "https://solariq.example";
    expect(sameOrigin(origin, origin)).toBe(true);
    expect(sameOrigin("https://solariq.example.attacker.example", origin)).toBe(false);
    expect(sameOrigin(null, origin)).toBe(false);
  });

  it("accepts one OAuth authorization code and rejects additional data", () => {
    const code = "af7f8599-cf61-4eb4-99d4-98a430158256";
    expect(providerCallbackCode(new URLSearchParams({ code }))).toBe(code);
    for (const query of [
      "",
      "code=short",
      "code=" + code + "&next=//outside.example",
      "code=" + code + "&code=" + code,
      "access_token=unexpected",
    ]) {
      expect(providerCallbackCode(new URLSearchParams(query))).toBeNull();
    }
  });

  it("requires fresh proof of the same account and exact deletion confirmation", () => {
    expect(canDeleteAccount("owner", "owner", "DELETE")).toBe(true);
    expect(canDeleteAccount("owner", "another", "DELETE")).toBe(false);
    expect(canDeleteAccount("owner", undefined, "DELETE")).toBe(false);
    expect(canDeleteAccount("owner", "owner", "delete")).toBe(false);
    expect(validProofCode("001234")).toBe(true);
    expect(validProofCode("12345")).toBe(false);
    expect(validProofCode("123456\n")).toBe(false);
  });

  it("supports passphrases and accounts for the provider byte ceiling", () => {
    expect(newPassword.safeParse("simple long passhrase").success).toBe(true);
    expect(newPassword.safeParse("abcdefghijklm").success).toBe(false);
    expect(newPassword.safeParse("🌞".repeat(19)).success).toBe(false);
    expect(loginPassword.safeParse("existing short").success).toBe(true);
    expect(emailInput.parse(" User@example.test ")).toBe("user@example.test");
  });

  it("keeps accounts unavailable without valid public settings or with a privileged key", () => {
    const full = {
      NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3100",
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_fixture_value",
    };
    expect(readAuthConfig(full)?.secure).toBe(false);
    expect(readAuthConfig({ ...full, NEXT_PUBLIC_SITE_URL: "https://example.test" })?.secure).toBe(
      true,
    );
    expect(
      readAuthConfig({
        ...full,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_server_only_fixture",
      }),
    ).toBeNull();
    expect(
      readAuthConfig({ ...full, NEXT_PUBLIC_SUPABASE_URL: "https://host.example/auth/v1" }),
    ).toBeNull();
    expect(readAuthConfig({})).toBeNull();
  });
});
