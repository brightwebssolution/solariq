import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { publicPaths } from "../../src/content/public-pages";
import { createDraft, emptyLoad } from "../../src/features/calculators/draft";
import {
  encodeShare,
  linkPrefix,
  saveDraft,
  storageKey,
} from "../../src/features/calculators/transfers";

async function calculate(page: Page) {
  await page.getByRole("button", { name: "Calculate", exact: true }).click();
}
const runtime = "/battery-runtime-calculator";
const combined = "/solar-battery-calculator";

test("server delivers public copy, unique metadata, preview controls and a real 404", async ({
  request,
  browser,
}) => {
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const path of publicPaths) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const html = await response.text();
    titles.add(html.match(/<title>(.*?)<\/title>/)?.[1] ?? "");
    descriptions.add(html.match(/<meta name="description" content="([^"]+)"/)?.[1] ?? "");
    expect(html).toContain('name="robots" content="noindex, nofollow"');
    expect(html).toContain('name="twitter:card" content="summary"');
    expect(html).not.toContain('rel="canonical"');
    expect(response.headers()["content-security-policy"]).toContain("object-src 'none'");
    expect(response.headers()["content-security-policy-report-only"]).toContain(
      "script-src 'self'",
    );
  }
  expect(titles.size).toBe(publicPaths.length);
  expect(descriptions.size).toBe(publicPaths.length);
  expect(titles).not.toContain("");
  expect(descriptions).not.toContain("");
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /");
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain("<loc>");
  expect((await request.get("/no-such-calculator")).status()).toBe(404);
  expect(await (await request.get("/share")).text()).toContain(
    'name="robots" content="noindex, nofollow"',
  );

  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Know your power before you buy.",
  );
  await expect(page.getByRole("link", { name: "Estimate runtime" })).toHaveAttribute(
    "href",
    runtime,
  );
  await context.close();
});

test("runtime validates capacity, switches units and preserves advanced mixed loads", async ({
  page,
}) => {
  await page.goto(runtime);
  await calculate(page);
  await expect(page.getByText("7.53 h", { exact: true }).first()).toBeVisible();
  await page.getByLabel("Capacity unit").selectOption("V_Ah");
  await expect(page.getByLabel("Battery voltage (V)")).toHaveValue("12");
  await page.getByLabel("Battery capacity (Ah)").fill("0");
  await calculate(page);
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Check these inputs");
  await page.getByLabel("Battery capacity (Ah)").fill("80");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByLabel("AC efficiency (%)", { exact: true }).fill("92");
  await page.getByText("Find an appliance", { exact: true }).click();
  await page.getByLabel("Search appliances").fill("cctv");
  await page.getByRole("button", { name: "Add CCTV camera" }).click();
  await expect(page.getByLabel("Power connection").nth(1)).toHaveValue("dc");
  await page.getByRole("button", { name: "Duplicate appliance 2" }).click();
  await expect(page.getByLabel("Power connection").nth(2)).toHaveValue("dc");
  await page.getByRole("button", { name: "Remove appliance 3" }).click();
  await page.getByRole("button", { name: "Simple", exact: true }).click();
  await expect(page.getByLabel("AC efficiency (%)", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await expect(page.getByLabel("AC efficiency (%)", { exact: true })).toHaveValue("92");
  await calculate(page);
  await expect(page.getByText("108 W", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Reset to defaults" }).click();
  await expect(page.getByLabel("Battery capacity (Wh)")).toHaveValue("960");
});

test("solar inputs and scheduled system sizing return engine-backed values", async ({ page }) => {
  await page.goto("/solar-panel-calculator");
  await calculate(page);
  await expect(page.getByText("1,350 Wh (1.35 kWh)", { exact: true })).toBeVisible();
  await page.getByLabel("Solar input type").selectOption("measured");
  await page.getByLabel("Measured power (W)").fill("123");
  await calculate(page);
  await expect(page.getByText("123 W", { exact: true }).first()).toBeVisible();
  await page.getByLabel("Solar input type").selectOption("daily");
  await page.getByLabel("Known daily generation (Wh)").fill("800");
  await calculate(page);
  await expect(page.getByText("800 Wh (0.8 kWh)", { exact: true }).first()).toBeVisible();

  await page.goto("/solar-system-sizing");
  await page.getByLabel("Desired backup (hours)").fill("7");
  await page.getByLabel("Starts at", { exact: true }).fill("20:00");
  await page.getByLabel("Ends at", { exact: true }).fill("01:00");
  await calculate(page);
  await expect(page.getByText("Required nominal battery", { exact: true })).toBeVisible();
  await expect(page.getByText("500 Wh (0.5 kWh)", { exact: true })).toBeVisible();
});

test("combined workflow and comparison show time-series alternatives and matching assumptions", async ({
  page,
}) => {
  await page.goto(combined);
  await page.getByLabel("Solar input type").selectOption("measured");
  await page.getByLabel("24-hour measured samples (W)").fill("1,2");
  await calculate(page);
  await expect(page.getByRole("main").getByRole("alert")).toContainText("one day's worth");
  await page.getByLabel("Solar input type").selectOption("rated");
  await calculate(page);
  await expect(page.getByText("First reserve event", { exact: true })).toBeVisible();
  await expect(page.getByText("First full-charge event", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Show 24-hour charts" }).click();
  await expect(page.getByRole("img", { name: /Battery state of charge over/ })).toBeVisible();
  await page.getByText("Read interval data", { exact: true }).click();
  await expect(page.getByRole("table")).toContainText("Five-minute steps");
  await page.getByRole("button", { name: "Next intervals" }).click();
  await expect(page.getByText("25–48 of 288")).toBeVisible();
  await page.setViewportSize({ width: 320, height: 760 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await page.goto("/compare");
  await page.getByLabel("System B capacity (Wh)").fill("1800");
  await expect(page.getByLabel("System B capacity (Wh)")).toHaveValue("1800");
  await calculate(page);
  await expect(page.getByRole("columnheader", { name: "System A" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "System B" })).toBeVisible();
  await expect(page.getByRole("row", { name: /Declared battery capacity/ })).toContainText(
    "1,800 Wh",
  );
});

test("local save, delete, corrupt storage and share imports are handled safely", async ({
  page,
}) => {
  await page.goto(runtime);
  await page.getByLabel("Appliance name").fill("Private kitchen label");
  await page.getByLabel("Battery capacity (Wh)").fill("1234");
  await calculate(page);
  await page.getByRole("button", { name: "Save on this device" }).click();
  await expect(page.getByText("Configuration saved on this device.")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Restore saved configuration" }).click();
  await expect(page.getByLabel("Battery capacity (Wh)")).toHaveValue("1234");
  await expect(page.getByLabel("Appliance name")).toHaveValue("Private kitchen label");
  await page.getByRole("button", { name: "Create share link" }).click();
  const link = page.getByLabel("Share link", { exact: true });
  await expect(link).toHaveValue(/\/share#config=/);
  const url = await link.inputValue();
  expect(Buffer.from(url.split("#config=")[1], "base64url").toString()).not.toContain(
    "Private kitchen label",
  );
  await page.goto(url);
  await page.getByRole("button", { name: "Open Battery runtime" }).click();
  await expect(page.getByLabel("Appliance name")).toHaveValue("Appliance 1");
  await expect(page.getByLabel("Battery capacity (Wh)")).toHaveValue("1234");
  await page.getByRole("button", { name: "Delete saved configuration" }).click();
  await expect(page.getByText("Saved configuration deleted.")).toBeVisible();
  await page.evaluate((key) => localStorage.setItem(key, "{corrupt"), storageKey("runtime"));
  await page.getByRole("button", { name: "Restore saved configuration" }).click();
  await expect(
    page.getByText("This configuration is invalid or uses an unsupported version."),
  ).toBeVisible();
  const encoded = encodeShare(createDraft("runtime"));
  await page.goto("/share" + linkPrefix + String(encoded) + "%");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("invalid");
});

test("explicit theme choice persists on reload", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(runtime);
  await page.getByLabel("Color theme").selectOption("dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByLabel("Color theme").selectOption("light");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("the calculated form passes dark-theme axe smoke", async ({
  browser,
  baseURL,
  browserName,
}) => {
  test.skip(
    browserName === "firefox" && process.platform === "win32",
    "The Windows headless Firefox renderer crashes during this scan in the Playwright worker.",
  );
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
    colorScheme: "dark",
  });
  try {
    const page = await context.newPage();
    await page.goto(runtime);
    await calculate(page);
    await expect(page.getByText("7.53 h", { exact: true }).first()).toBeVisible();
    const axe = await new AxeBuilder({ page })
      .include("main")
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(axe.violations).toEqual([]);
  } finally {
    await context.close();
  }
});

test("prepares a route for an offline reload and preserves calculations and saves", async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Offline reload instrumentation uses Chromium.");
  await page.goto(runtime);
  await page.evaluate(() => caches.open("solariq-public-docs-v0"));
  await page.getByRole("button", { name: "Make available offline" }).click();
  await expect(page.getByText("Ready offline on this device.")).toBeVisible({ timeout: 25_000 });
  expect(await page.evaluate(() => caches.keys())).not.toContain("solariq-public-docs-v0");
  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByText("Offline. This calculator is ready.")).toBeVisible();
  await calculate(page);
  await expect(page.getByText("7.53 h", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Save on this device" }).click();
  await expect(page.getByText("Configuration saved on this device.")).toBeVisible();
  await context.setOffline(false);
});

test("downloads a multipage PDF and a JSON configuration, then reimports the file", async ({
  page,
  browserName,
}, info) => {
  test.skip(browserName !== "chromium", "PDF download inspection uses the Chromium lab runner.");
  await page.goto(runtime);
  const draft = createDraft("runtime");
  draft.loads = Array.from({ length: 41 }, (_, index) => ({
    ...emptyLoad,
    name: "Ẹ̀kọ́ Café façade · very long appliance label used for layout checks " + (index + 1),
    watts: "12",
    output: "dc",
  }));
  const storage = new Map<string, string>();
  saveDraft(
    {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => {
        storage.set(key, value);
      },
      removeItem: (key) => {
        storage.delete(key);
      },
    },
    draft,
  );
  const key = storageKey("runtime");
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), {
    key,
    value: storage.get(key)!,
  });
  await page.getByRole("button", { name: "Restore saved configuration" }).click();
  await expect(page.getByText("Configuration restored.")).toBeVisible();
  const downloadPdf = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF report" }).click();
  const pdf = await downloadPdf;
  const pdfPath = info.outputPath("runtime-multipage.pdf");
  await pdf.saveAs(pdfPath);
  const pdfBody = await readFile(pdfPath, "latin1");
  expect(pdfBody).toMatch(/^%PDF-/);
  expect((pdfBody.match(/\/Type \/Page\b/g) ?? []).length).toBeGreaterThan(1);
  expect(pdfBody).toContain("NotoSans");
  await info.attach("Rendered report fixture", { path: pdfPath, contentType: "application/pdf" });

  const downloadJson = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download JSON" }).click();
  const json = await downloadJson;
  const jsonPath = info.outputPath("configuration.json");
  await json.saveAs(jsonPath);
  expect(await readFile(jsonPath, "utf8")).not.toContain("very long appliance");
  await page.getByRole("button", { name: "Reset to defaults" }).click();
  await page.getByLabel("Import JSON configuration").setInputFiles(jsonPath);
  await expect(page.getByText("Configuration imported.")).toBeVisible();
  await expect(page.getByLabel("Appliance name").first()).toHaveValue("Appliance 1");
});
