import { expect, test } from "@playwright/test";
import { createHmac } from "node:crypto";

test("administration rejects an anonymous visitor and sends private response headers", async ({
  request,
}) => {
  const response = await request.get("/admin", { maxRedirects: 0 });
  expect(response.status()).toBe(404);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(response.headers()["x-robots-tag"]).toContain("noindex");
  expect(await response.text()).not.toContain("Published equipment");
});

test("unknown equipment pages are excluded from public content", async ({ request }) => {
  const response = await request.get("/solar-generators/unknown-fixture");
  expect(response.status()).toBe(404);
});

function authenticatorCode(secret: string) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...secret.toUpperCase().replace(/=+$/, "")]
    .map((character) => alphabet.indexOf(character).toString(2).padStart(5, "0"))
    .join("");
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => Number.parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const hash = createHmac("sha1", key).update(counter).digest();
  const offset = hash[hash.length - 1] & 15;
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, "0");
}

test("a local administrator completes TOTP before opening the dashboard", async ({ page }) => {
  const email = process.env.SOLARIQ_TEST_ADMIN_EMAIL;
  const password = process.env.SOLARIQ_TEST_ADMIN_PASSWORD;
  test.skip(!email || !password, "Requires a disposable local Auth administrator.");
  test.setTimeout(120_000);
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByLabel("Email address").fill(email!);
  await page.getByLabel("Password", { exact: true }).fill(password!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Your SolarIQ account" })).toBeVisible();
  await page.goto("/admin", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Administrator verification" })).toBeVisible();
  await expect(page.getByText("Published equipment", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Set up authenticator" }).click();
  const key = page.locator("main code");
  await expect(key).toBeVisible();
  const secret = (await key.textContent())?.trim() ?? "";
  expect(secret).toMatch(/^[A-Z2-7]+=*$/i);
  await page.getByLabel("Six-digit code").fill(authenticatorCode(secret));
  await page.getByRole("button", { name: "Verify authenticator" }).click();
  await expect(page.getByRole("heading", { name: "Administration", exact: true })).toBeVisible({
    timeout: 15000,
  });
  await expect(page.getByText("Published equipment", { exact: true })).toBeVisible();
});
