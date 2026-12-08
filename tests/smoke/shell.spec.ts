import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("serves the public shell with metadata and security headers", async ({ request }) => {
  const response = await request.get("/");

  expect(response.status()).toBe(200);
  expect(response.headers()).toMatchObject({
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "referrer-policy": "strict-origin-when-cross-origin",
    "permissions-policy": "camera=(), microphone=(), geolocation=()",
  });
  expect(response.headers()).not.toHaveProperty("x-powered-by");
  const html = await response.text();
  expect(html).toContain("<title>Free Solar Energy Calculators | SolarIQ by Bright Webs</title>");
  expect(html).toContain("Know your power before you buy.");
  expect(html).toContain('src="/icon.svg"');
  const socialImage = await request.get("/brand/solariq-social.png");
  expect(socialImage.status()).toBe(200);
  expect(socialImage.headers()["content-type"]).toContain("image/png");
  const imageBytes = await socialImage.body();
  expect([imageBytes.readUInt32BE(16), imageBytes.readUInt32BE(20)]).toEqual([1200, 630]);
});

for (const [colorScheme, background] of [
  ["light", "rgb(248, 250, 252)"],
  ["dark", "rgb(2, 6, 23)"],
] as const) {
  test(
    colorScheme + " shell fits mobile screens and supports keyboard navigation",
    async ({ page, browserName }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.setViewportSize({ width: 320, height: 720 });
      await page.goto("/");

      const main = page.getByRole("main");
      await expect(main.getByRole("heading", { level: 1 })).toHaveText(
        "Know your power before you buy.",
      );
      await expect(page.locator("body")).toHaveCSS("background-color", background);

      const skipLink = page.getByRole("link", { name: "Skip to content" });
      // Windows WebKit's headless build skips links in its tab sequence.
      if (browserName === "webkit" && process.platform === "win32") {
        await skipLink.focus();
      } else {
        await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
      }
      await expect(skipLink).toBeFocused();
      await expect(skipLink).toBeInViewport();
      await page.keyboard.press("Enter");
      await expect(main).toBeFocused();

      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(violations).toEqual([]);

      for (const width of [320, 375, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 720 });
        const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
        expect(scrollWidth).toBeLessThanOrEqual(width);
      }
    },
  );
}
