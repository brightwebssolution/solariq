import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("keeps the results panel sticky in the desktop layout", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/battery-runtime-calculator");
  await page.getByRole("button", { name: "Calculate", exact: true }).click();
  const results = page.getByRole("region", { name: "Results", exact: true });
  await expect(results).toHaveCSS("position", "sticky");
  await expect(results.getByText(/battery draw\./)).toBeVisible();
});

test.use({ hasTouch: true });

test("opens a verified preset offline and keeps edited inputs through a local restore", async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "The offline lifecycle uses Chromium service worker coverage.",
  );
  await page.setViewportSize({ width: 320, height: 780 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/battery-runtime-calculator");
  const capacity = page.getByRole("spinbutton", { name: "Battery capacity (Wh)" });
  const initialCapacity = await capacity.inputValue();
  await page.getByRole("button", { name: "Make available offline" }).click();
  await expect(page.getByText("Ready offline on this device.")).toBeVisible({ timeout: 25000 });
  await context.setOffline(true);
  await page.getByText("Choose a portable power station", { exact: true }).focus();
  await page.keyboard.press("Enter");
  await page
    .getByRole("searchbox", { name: "Search manufacturer, series or model" })
    .fill("river 2");
  await page.getByLabel("Equipment model").selectOption("ecoflow-river-2-ng");
  await expect(capacity).toHaveValue("256");
  await capacity.fill("250");
  await expect(page.getByText(/Modified specification/)).toBeVisible();
  await page.getByRole("button", { name: "Calculate", exact: true }).click();
  await page.getByText("Where does the remaining energy go?", { exact: true }).tap();
  await expect(page.getByRole("meter")).toBeVisible();
  await page.getByRole("button", { name: "Save on this device", exact: true }).click();
  await expect(page.getByText("Configuration saved on this device.")).toBeVisible();
  await page.reload();
  await expect(capacity).toHaveValue(initialCapacity);
  await page.getByRole("button", { name: /restore saved/i }).click();
  await expect(page.getByText("Configuration restored.")).toBeVisible();
  await expect(capacity).toHaveValue("250");
  await expect(page.getByText("Choose a portable power station · preset selected")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("shows rated and estimated energy in a compact, accessible breakdown", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/battery-runtime-calculator");
  await expect(page.getByRole("button", { name: "Calculate", exact: true })).toBeEnabled();
  const picker = page.getByText("Choose a portable power station", { exact: true });
  await picker.focus();
  await page.keyboard.press("Enter");
  await page
    .getByRole("searchbox", { name: "Search manufacturer, series or model" })
    .fill("OPS-7101U");
  await expect(page.getByLabel("Equipment model").locator("option").last()).toHaveText(
    /896 Wh rated .* W continuous AC/,
  );
  await page.getByLabel("Equipment model").selectOption("oraimo-powerstation-1000-ng");
  await expect(page.getByRole("spinbutton", { name: "Battery capacity (Wh)" })).toHaveValue("896");
  await page.getByRole("button", { name: "Calculate", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Results", exact: true })).toBeFocused();
  await expect(page.getByText(/effective capacity × .* starting charge/)).toBeVisible();
  const breakdown = page.getByText("Where does the remaining energy go?", { exact: true });
  await breakdown.click();
  const ledger = page.locator("details").filter({ has: breakdown });
  for (const label of [
    "Rated battery capacity",
    "Available battery energy",
    "Estimated energy delivered to appliances",
    "AC conversion losses",
    "Inverter idle consumption",
    "Reserve threshold",
    "Retained battery energy",
  ]) {
    await expect(ledger.getByRole("term").filter({ hasText: label })).toBeVisible();
  }
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
    const scan = await new AxeBuilder({ page }).include(".calculator-wrapper").analyze();
    expect(scan.violations).toEqual([]);
  }
});
