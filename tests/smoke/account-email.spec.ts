import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";

async function codeFor(request: APIRequestContext, email: string, purpose: string) {
  const origin = new URL(process.env.SOLARIQ_TEST_MAIL_URL!);
  if (!["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname)) {
    throw new Error("Use a disposable loopback mail capture service.");
  }
  let code = "";
  await expect
    .poll(async () => {
      const url = new URL("messages", origin);
      url.searchParams.set("to", email);
      url.searchParams.set("purpose", purpose);
      const response = await request.get(url.href);
      if (response.ok()) code = (await response.json()).code ?? "";
      return /^\d{6}$/.test(code);
    })
    .toBe(true);
  return code;
}

test("registers, recovers, resumes a guest setup, signs out and deletes a verified account", async ({
  browserName,
  page,
  request,
}) => {
  test.skip(
    !process.env.SOLARIQ_TEST_MAIL_URL || browserName !== "chromium",
    "Requires Chromium and a real loopback Supabase Auth instance with captured test email.",
  );
  test.setTimeout(120_000);
  const email = "phase4-" + randomUUID() + "@example.test";
  const secret = "disposable passphrase " + randomUUID().slice(0, 10);
  const newSecret = "updated fixture passphrase " + randomUUID().slice(0, 10);
  const runtime = "/battery-runtime-calculator";

  await page.goto(runtime);
  await page.getByRole("button", { name: "Make available offline" }).click();
  await expect(page.getByText("Ready offline on this device.")).toBeVisible({ timeout: 25_000 });
  await page.getByRole("button", { name: "Calculate", exact: true }).click();
  await expect(page.getByText("7.53 h", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Save on this device", exact: true }).click();
  await expect(page.getByText("Configuration saved on this device.")).toBeVisible();
  const saved = await page.evaluate(() => localStorage.getItem("solariq.configuration.v1.runtime"));
  await page.getByRole("button", { name: "Sign in and return", exact: true }).click();
  await page.getByRole("link", { name: "Create an account", exact: true }).click();
  const newPassword = page.getByLabel("New password");
  await page.getByRole("button", { name: "Show password", exact: true }).click();
  await expect(newPassword).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password", exact: true }).click();
  await expect(newPassword).toHaveAttribute("type", "password");
  await page.getByLabel("Email address").fill(email);
  await newPassword.fill(secret);
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Verify your email" })).toBeVisible();
  const verifyButton = page.getByRole("button", { name: "Verify email", exact: true });
  const verification = page.locator("form").filter({ has: verifyButton });
  await verification.getByLabel("Email address").fill(email);
  await verification
    .getByLabel("Six-digit code")
    .fill(await codeFor(request, email, "verification"));
  await verifyButton.click();
  await expect(page.getByText("Your guest configuration is ready on this device.")).toBeVisible();
  expect(new URL(page.url()).pathname).toBe(runtime);
  expect(await page.evaluate(() => localStorage.getItem("solariq.configuration.v1.runtime"))).toBe(
    saved,
  );

  await page.goto("/account");
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  if (process.env.SOLARIQ_TEST_WORKSPACE === "true") {
    test.setTimeout(180_000);
    await page.goto(runtime);
    await page.getByRole("button", { name: "Calculate", exact: true }).click();
    await page.getByRole("link", { name: "Save to your account" }).click();
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("Hosted save fixture");
    await page.getByLabel("Save as").selectOption("plan");
    await page.getByRole("button", { name: "Save configuration", exact: true }).click();
    await expect(page.getByText("Saved to your account.", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "View saved calculation" }).click();
    await expect(page.getByRole("heading", { name: "Hosted save fixture" })).toBeVisible();
    await page.goto("/account");
    await page.getByText("Import configurations from this browser", { exact: true }).click();
    await page.getByRole("button", { name: "Find local configurations" }).click();
    await page.getByRole("button", { name: "Import Battery runtime" }).click();
    await expect(page.getByText("Saved to your account.", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Import Battery runtime" }).click();
    await expect(page.getByText("This configuration is already in your account.")).toBeVisible();
    const original = page
      .getByRole("listitem")
      .filter({ has: page.getByRole("heading", { name: "Battery runtime", exact: true }) })
      .getByRole("link", { name: "Open original configuration" });
    await expect(original).toHaveCount(1);
    await original.click();
    await expect(page.getByRole("heading", { name: "Battery runtime", exact: true })).toBeVisible();
    await expect(page.getByText("7.53 h", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Calculate", exact: true }).click();
    await expect(page.getByText("7.53 h", { exact: true }).first()).toBeVisible();
    await page.getByRole("link", { name: "Back to saved workspace" }).click();
    await page.getByText("Add equipment", { exact: true }).click();
    await page.getByLabel("Nickname").fill("Fixture battery");
    await page.getByLabel("Capacity (Wh)", { exact: true }).fill("800");
    await page.getByLabel("Continuous AC output (W)", { exact: true }).fill("500");
    await page.getByRole("button", { name: "Save equipment", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Fixture battery" })).toBeVisible();
    await page.getByText("Request missing equipment", { exact: true }).click();
    await page.getByLabel("Manufacturer", { exact: true }).fill("Fixture");
    await page.getByLabel("Product name", { exact: true }).fill("Workspace station");
    await page.getByRole("button", { name: "Submit equipment request" }).click();
    await expect(page.getByRole("heading", { name: "Fixture Workspace station" })).toBeVisible();
    expect(
      await page.evaluate(() => localStorage.getItem("solariq.configuration.v1.runtime")),
    ).toBe(saved);
  }
  const privatePage = await page.request.get("/account");
  expect(privatePage.headers()["cache-control"]).toContain("no-store");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByText("You’re signed out on this device.")).toBeVisible();
  await page.goto("/account");
  await expect(page.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible();
  const cachedPaths = await page.evaluate(async () => {
    const names = (await caches.keys()).filter((name) => name.startsWith("solariq-"));
    const entries = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()));
    return entries.flat().map(({ url }) => new URL(url).pathname);
  });
  expect(cachedPaths).toContain(runtime);
  expect(
    cachedPaths.some((path) =>
      /^\/(?:account|auth|login|register|verify-email|forgot-password|reset-password)(?:\/|$)/.test(
        path,
      ),
    ),
  ).toBe(false);

  await page.goto("/forgot-password", { waitUntil: "networkidle" });
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Send recovery code" }).click();
  await expect(
    page.getByText("If the account can receive this email, a one-time code will arrive shortly."),
  ).toBeVisible();
  await page.goto("/reset-password", { waitUntil: "networkidle" });
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Six-digit code").fill(await codeFor(request, email, "recovery"));
  await page.getByLabel("New password").fill(newSecret);
  await page.getByRole("button", { name: "Reset password" }).click();
  await expect(
    page.getByText("Your password was changed. Sign in with your new password."),
  ).toBeVisible();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(newSecret);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText(email, { exact: true })).toBeVisible();

  await page.getByText("Delete your account", { exact: true }).click();
  await page.getByRole("button", { name: "Send deletion code" }).click();
  await expect(page.getByText("Check your email for a deletion code.")).toBeVisible();
  await page.getByLabel("Six-digit code").fill(await codeFor(request, email, "deletion"));
  await page.getByLabel("Type DELETE to confirm").fill("DELETE");
  await page.getByRole("button", { name: "Permanently delete account" }).click();
  await expect(
    page.getByText(
      "Your SolarIQ account was deleted. Guest configurations on this device are still available.",
    ),
  ).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("solariq.configuration.v1.runtime"))).toBe(
    saved,
  );
  await page.goto("/account");
  await expect(page.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible();
});
