// Shared settings for the end-to-end suite. Plain .mjs so the runner, the Playwright config and
// the specs all read the same values.
import { existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const APP_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const PORT = Number(process.env.E2E_PORT || 8091);
export const BASE_URL = `http://127.0.0.1:${PORT}`;

/** Fixed pool of tester accounts. The app's allowlist matches exact emails, so they are listed up front. */
export const POOL_SIZE = 60;
export const TESTER_PASSWORD = "E2e-Passw0rd-123";
export const OWNER_EMAIL = "e2e-owner@example.test";
export const OUTSIDER_EMAIL = "e2e-outsider@example.test"; // deliberately NOT on the allowlist
export const poolEmail = (i) => `e2e-${String(i).padStart(2, "0")}@example.test`;
export const POOL = Array.from({ length: POOL_SIZE }, (_, i) => poolEmail(i + 1));
export const ALLOWED_EMAILS = [OWNER_EMAIL, ...POOL];

/**
 * The only database the suite will touch. Refuses anything that is not a local database with
 * "e2e_test" in its name, so production or demo data can never be wiped or written by mistake.
 * It deliberately ignores DATABASE_URL: only E2E_DATABASE_URL (or TEST_DATABASE_URL) is read.
 */
export function assertSafeDatabaseUrl(raw) {
  if (!raw) throw new Error("E2E_DATABASE_URL (or TEST_DATABASE_URL) is not set.");
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("The test database URL is not a valid URL.");
  }
  const name = decodeURIComponent(url.pathname.replace(/^\//, ""));
  if (!["127.0.0.1", "localhost", "::1", "[::1]"].includes(url.hostname)) {
    throw new Error(`Refusing to run: the test database host must be local (got "${url.hostname}").`);
  }
  if (!/e2e_test/i.test(name)) {
    throw new Error(`Refusing to run: the test database name must contain "e2e_test" (got "${name}").`);
  }
  return raw;
}

export const LOCAL_PG_URL = `postgres://e2e@127.0.0.1:${process.env.E2E_PG_PORT || 54329}/intents_e2e_test`;

export function databaseUrl() {
  return assertSafeDatabaseUrl(process.env.E2E_DATABASE_URL || process.env.TEST_DATABASE_URL || LOCAL_PG_URL);
}

/** Environment given to the app under test. Built from scratch: nothing inherited can point it at real data. */
export function serverEnv(mode = "production") {
  const path = `${join(APP_ROOT, "node_modules", ".bin")}:${process.env.PATH ?? ""}`;
  return {
    PATH: path,
    HOME: process.env.HOME ?? "/tmp",
    NODE_ENV: mode,
    DATABASE_URL: databaseUrl(),
    DEMO_MODE: "true",
    DEMO_ALLOWED_EMAIL: ALLOWED_EMAILS.join(","),
    DEMO_OWNER_EMAIL: OWNER_EMAIL,
    BETTER_AUTH_SECRET: "e2e-secret-e2e-secret-e2e-secret-0123456789",
    BETTER_AUTH_URL: BASE_URL,
    CRON_SECRET: "e2e-cron-secret",
    VITE_AUTH_ENABLED: "true",
    // No mail provider: sign-up does not wait for email verification.
  };
}

/**
 * Chromium to launch. Playwright's own build when its exact revision is installed; otherwise the
 * newest build under PLAYWRIGHT_BROWSERS_PATH (a machine with an older pre-installed Chromium).
 * Set E2E_CHROMIUM_PATH to force one.
 */
export async function chromiumPath() {
  if (process.env.E2E_CHROMIUM_PATH) return process.env.E2E_CHROMIUM_PATH;
  const { chromium } = await import("@playwright/test");
  const own = chromium.executablePath();
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH;
  const headlessShell = own.replace(/chromium-(\d+)\/chrome-linux64\/chrome$/, "chromium_headless_shell-$1");
  if (existsSync(own) && (headlessShell === own || existsSync(headlessShell))) return undefined;
  if (!base || !existsSync(base)) return undefined;
  const dirs = readdirSync(base).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse();
  for (const dir of dirs) {
    const exe = join(base, dir, "chrome-linux64", "chrome");
    if (existsSync(exe)) return exe;
  }
  return undefined;
}
