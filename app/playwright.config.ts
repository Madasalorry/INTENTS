// Playwright configuration for the INTENTS end-to-end suite. Run it with `npm run test:e2e`, which
// prepares the throwaway database, starts the app and builds the report (see e2e/run.mjs and
// docs/testing/E2E_TESTING.md). Running `npx playwright test` directly works only against an app and
// database that run.mjs has already prepared.
import { defineConfig } from "@playwright/test";
import { BASE_URL, chromiumPath } from "./e2e/lib/config.mjs";

const executablePath = await chromiumPath();
const out = process.env.E2E_OUT_DIR || "e2e/.out";
const tag = process.env.E2E_RESULTS_TAG || "main";

export default defineConfig({
  testDir: "./e2e/specs",
  outputDir: `${out}/artifacts`,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["json", { outputFile: `${out}/results-${tag}.json` }]],
  globalSetup: "./e2e/global-setup.ts",
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
    launchOptions: executablePath ? { executablePath } : {},
    viewport: { width: 390, height: 844 },
  },
  projects: [
    { name: "backend", testMatch: /backend\/.*\.spec\.ts/ },
    { name: "api", testMatch: /api\/.*\.spec\.ts/ },
    { name: "mechanics", testMatch: /mechanics\/.*\.spec\.ts/ },
    { name: "browser", testMatch: /browser\/.*\.spec\.ts/ },
    { name: "audit", testMatch: /audit\/.*\.spec\.ts/ },
  ],
});
