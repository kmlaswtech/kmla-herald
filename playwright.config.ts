import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:4174";
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  use: { baseURL, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npm run build && npm start",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
        // Fixture content stands in for Pages CMS; votes and files stay in a separate folder.
        env: {
          HERALD_CONTENT_DIR: "test/fixtures/content",
          HERALD_STATE_DIR: ".wrangler/e2e",
        },
      },
});
