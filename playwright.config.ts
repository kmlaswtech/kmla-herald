import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:4174";
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: "editor.spec.ts",
    },
    // Publishes new items, so it waits until the tests that count them are done.
    {
      name: "editor",
      use: { ...devices["Desktop Chrome"] },
      testMatch: "editor.spec.ts",
      dependencies: ["chromium"],
      fullyParallel: false,
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npm run build && npm start",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
        // A sample newspaper, kept apart from the local one.
        env: {
          HERALD_SAMPLE: "test/fixtures",
          HERALD_STATE_DIR: ".wrangler/e2e",
        },
      },
});
