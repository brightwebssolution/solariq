import { expect, test } from "@playwright/test";

test("account entry points fail closed and public content stays independent", async ({
  request,
  page,
}) => {
  test.skip(
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    "This project checks the credentials-absent build.",
  );
  for (const path of [
    "/account",
    "/login",
    "/register",
    "/verify-email",
    "/forgot-password",
    "/reset-password",
  ]) {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(response.headers()["x-robots-tag"]).toContain("noindex");
    expect(await response.text()).toContain("Accounts are unavailable");
  }
  const callback = await request.get("/auth/callback", { maxRedirects: 0 });
  expect(callback.status()).toBe(503);
  expect(callback.headers()["cache-control"]).toContain("no-store");
  await page.goto("/battery-runtime-calculator");
  await expect(page.getByRole("link", { name: "Account", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Sign in and return" })).toHaveCount(0);
  await page.getByRole("button", { name: "Calculate", exact: true }).click();
  await expect(page.getByText("7.53 h", { exact: true }).first()).toBeVisible();
});
