import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright config — Spec 15 · Buddy edge states e2e
 *
 * Runs against the Vite dev server (http://localhost:1420, configured in vite.config.ts).
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 15_000,
  retries: 0,
  use: {
    baseURL: "http://localhost:1420",
    headless: true,
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:1420",
    reuseExistingServer: true,
    timeout: 30_000,
  },
});
