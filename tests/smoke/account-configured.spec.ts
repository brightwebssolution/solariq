import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("configured account pages keep anonymous sessions private and usable", async ({
  page,
  request,
  browserName,
}) => {
  test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL, "Requires a configured local account build.");
  const account = await request.get("/account", { maxRedirects: 0 });
  expect(account.status()).toBe(307);
  expect(account.headers().location).toBe("/login");
  expect(account.headers()["cache-control"]).toContain("no-store");

  const accountUrl = new URL("/account", process.env.NEXT_PUBLIC_SITE_URL);
  await page
    .context()
    .addCookies([{ name: "solariq-auth", value: "invalid-session", url: accountUrl.origin }]);
  const malformed = await page.request.get("/account", { maxRedirects: 0 });
  expect(malformed.status()).toBe(307);
  expect(malformed.headers().location).toBe("/login");
  await page.context().clearCookies();

  const callback = await request.get("/auth/callback?next=//outside.example", { maxRedirects: 0 });
  expect(callback.status()).toBe(303);
  expect(new URL(callback.headers().location).pathname).toBe("/login");
  expect(callback.headers()["referrer-policy"]).toBe("no-referrer");
  expect(callback.headers()["x-robots-tag"]).toContain("noindex");

  await page.setViewportSize({ width: 320, height: 760 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  const login = await page.goto("/login");
  expect(login?.headers()["referrer-policy"]).toBe("strict-origin");
  await expect(page.getByLabel("Email address")).toBeVisible();
  const password = page.getByLabel("Password", { exact: true });
  await expect(password).toHaveAttribute("autocomplete", "current-password");
  await page.getByRole("button", { name: "Show password", exact: true }).press("Enter");
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password", exact: true }).press("Enter");
  await expect(password).toHaveAttribute("type", "password");
  await expect(page.getByRole("link", { name: "Forgot password?" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  if (browserName === "chromium") {
    const result = await new AxeBuilder({ page })
      .include("main")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(result.violations).toEqual([]);
  }
});
