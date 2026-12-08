import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3100";

const engines =
  process.env.SOLARIQ_TEST_BROWSERS === "all"
    ? (["chromium", "firefox", "webkit"] as const)
    : (["chromium"] as const);

export default defineConfig({
  projects: engines.map((browserName) => ({
    name: browserName,
    use: {
      browserName,
      // The Windows headless software compositor can crash during the contrast scan.
      ...(browserName === "firefox" && process.platform === "win32"
        ? { launchOptions: { firefoxUserPrefs: { "gfx.webrender.software.d3d11": false } } }
        : {}),
    },
  })),
  testDir: "./tests/smoke",
  timeout: 60_000,
  use: { baseURL },
  webServer: {
    command: "node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3100",
    url: baseURL,
  },
});
