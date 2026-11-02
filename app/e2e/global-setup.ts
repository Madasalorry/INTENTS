import { chromium, type FullConfig } from "@playwright/test";
import { BASE_URL, chromiumPath, databaseUrl } from "./lib/config.mjs";

/** Re-checks the database guard, then warms the dev server so its first-request bundling cannot make a test flaky. */
export default async function globalSetup(_config: FullConfig) {
  databaseUrl();
  const executablePath = await chromiumPath();
  const browser = await chromium.launch(executablePath ? { executablePath } : {});
  try {
    const page = await browser.newPage();
    for (const path of ["/login", "/"]) {
      await page.goto(`${BASE_URL}${path}`, { waitUntil: "networkidle" }).catch(() => undefined);
    }
    await page.waitForTimeout(1500);
    await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" }).catch(() => undefined);
  } finally {
    await browser.close();
  }
}
