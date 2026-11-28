#!/usr/bin/env node
/**
 * One command for the whole end-to-end suite:  npm run test:e2e
 *
 *   1. checks the database guard (local, name contains "e2e_test"; never DATABASE_URL)
 *   2. starts the throwaway local Postgres if no E2E_DATABASE_URL was given
 *   3. wipes that database's public schema, migrates it and seeds the demo profiles
 *   4. starts the app (dev server, sign-in on, demo mode, allowlisted test emails)
 *   5. runs Playwright: backend, api, mechanics and browser projects, then the audit project
 *   6. stops the app and writes the report (e2e/.out/REPORT.md and results.json)
 *
 * Options: --grep <text>  --project <name>  --headed  --keep-server  --no-report
 *          --reuse-db  keep the database from the last run (skip wipe, migrate and seed); for developing the audit
 *          --changed [base]  run only the specs affected by files changed since base (default origin/main),
 *                  using e2e/affected.json; runs nothing if no spec is affected. Add --dry-run to only print the pick.
 *          --dev   run the Vite dev server instead of a production build (default is the production build,
 *                  because the dev server's hydration differs from what testers get)
 * Exit code 0 only when nothing failed.
 */
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, rmSync, openSync, existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";
import { affectedSpecs, changedFiles } from "./lib/affected.mjs";
import { APP_ROOT, BASE_URL, LOCAL_PG_URL, PORT, databaseUrl, serverEnv } from "./lib/config.mjs";
import { displayKnownIssues } from "./lib/show-known-issues.mjs";
import { captureFailures } from "./lib/capture-failures.mjs";
import { compactFailures } from "./lib/compact-failures.mjs";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

// --changed: decide which specs to run before any setup, so an empty pick costs nothing.
let pickedSpecs = null; // null = whole suite
if (flag("--changed")) {
  const next = option("--changed");
  const base = next && !next.startsWith("--") ? next : "origin/main";
  const pick = affectedSpecs(APP_ROOT, changedFiles(join(APP_ROOT, ".."), base));
  for (const line of pick.why) console.log(`[e2e] changed: ${line}`);
  if (pick.all) console.log(`[e2e] --changed vs ${base}: whole suite`);
  else {
    pickedSpecs = pick.specs;
    console.log(`[e2e] --changed vs ${base}: ${pickedSpecs.length ? pickedSpecs.join(" ") : "no specs affected"}`);
  }
  if (flag("--dry-run")) process.exit(0);
  if (pickedSpecs && pickedSpecs.length === 0) process.exit(0);
}

// Display known issues before running tests
displayKnownIssues();

const OUT = join(APP_ROOT, "e2e", ".out");
if (!flag("--reuse-db")) rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const url = databaseUrl(); // throws unless the database is local and named *e2e_test*
console.log(`[e2e] database: ${url.replace(/\/\/[^@]*@/, "//***@")}`);

if (!process.env.E2E_DATABASE_URL && !process.env.TEST_DATABASE_URL && url === LOCAL_PG_URL) {
  const started = spawnSync("bash", [join(APP_ROOT, "e2e/tools/local-pg.sh"), "start"], { stdio: "inherit" });
  if (started.status !== 0) {
    console.error("[e2e] could not start the local Postgres. Set E2E_DATABASE_URL to a throwaway local database instead.");
    process.exit(2);
  }
}

// Wipe and rebuild only the test database's schema.
const reuse = flag("--reuse-db");
if (!reuse) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query("drop schema if exists public cascade");
    await client.query("create schema public");
  } finally {
    await client.end();
  }
}
const dev = flag("--dev");
const env = serverEnv(dev ? "development" : "production");
// Quiet: the output goes to e2e/.out/<name>.log and is printed only if the step fails.
const sh = (cmd, cmdArgs, name = cmdArgs.at(-1).replace(/\W+/g, "-")) => {
  const r = spawnSync(cmd, cmdArgs, { cwd: APP_ROOT, env, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const text = `${r.stdout ?? ""}${r.stderr ?? ""}`;
  writeFileSync(join(OUT, `${name}.log`), text);
  if (r.status !== 0) {
    console.error(text);
    console.error(`[e2e] ${cmd} ${cmdArgs.join(" ")} failed`);
    process.exit(2);
  }
};
if (!reuse) {
  sh("node", ["scripts/migrate.mjs"], "migrate");
  console.log("[e2e] database migrated");
  sh("node", ["scripts/seed-demo.mjs"], "seed");
}

// Start the app: a production build by default, the dev server with --dev.
if (!dev) {
  console.log("[e2e] building the app (production)...");
  sh("node", ["scripts/with-app-env.mjs", "vite", "build"], "build");
}
const log = openSync(join(OUT, "server.log"), "w");
const server = spawn("node", ["scripts/with-app-env.mjs", "vite", dev ? "dev" : "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], {
  cwd: APP_ROOT,
  env,
  stdio: ["ignore", log, log],
  detached: true,
});
let serverExited = false;
server.on("exit", () => (serverExited = true));
const stop = () => {
  if (serverExited || flag("--keep-server")) return;
  try {
    process.kill(-server.pid, "SIGTERM");
  } catch {
    /* already gone */
  }
};
process.on("SIGINT", () => (stop(), process.exit(130)));
process.on("exit", stop);

async function waitForServer() {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    if (serverExited) throw new Error("the app exited early; see e2e/.out/server.log");
    try {
      const res = await fetch(`${BASE_URL}/login`);
      if (res.status === 200) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("the app did not start within 120 s; see e2e/.out/server.log");
}
await waitForServer();
console.log(`[e2e] app is up at ${BASE_URL}`);

function playwright(tag, extra) {
  const r = spawnSync(join(APP_ROOT, "node_modules/.bin/playwright"), ["test", ...extra], {
    cwd: APP_ROOT,
    env: { ...process.env, ...env, E2E_RESULTS_TAG: tag, E2E_OUT_DIR: "e2e/.out", E2E_DATABASE_URL: url },
    stdio: "inherit",
  });
  return r.status ?? 1;
}

const common = [];
if (option("--grep")) common.push("--grep", option("--grep"));
if (flag("--headed")) common.push("--headed");
const only = option("--project");
let status = 0;
if (pickedSpecs) {
  const files = (dir) => pickedSpecs.filter((f) => (dir === "audit") === f.startsWith("audit/")).map((f) => `e2e/specs/${f}`);
  const mainFiles = files("main");
  const auditFiles = files("audit");
  const main = mainFiles.length ? playwright("main", ["--project=backend", "--project=api", "--project=mechanics", "--project=browser", ...common, ...mainFiles]) : 0;
  const audit = auditFiles.length ? playwright("audit", ["--project=audit", ...common, ...auditFiles]) : 0;
  status = main || audit;
} else if (only) {
  status = playwright(only === "audit" ? "audit" : "main", ["--project", only, ...common]);
} else {
  const main = playwright("main", ["--project=backend", "--project=api", "--project=mechanics", "--project=browser", ...common]);
  const audit = playwright("audit", ["--project=audit", ...common]);
  status = main || audit;
}

stop();
if (!flag("--no-report")) {
  const r = spawnSync("node", [join(APP_ROOT, "e2e/report/generate.mjs")], { cwd: APP_ROOT, stdio: "inherit" });
  if (r.status !== 0) status = status || 3;
}
console.log(existsSync(join(OUT, "REPORT.md")) ? `[e2e] report: e2e/.out/REPORT.md` : "[e2e] no report written");

// Capture failures and update knowledge base
if (!flag("--no-report")) {
  try {
    const hasNew = captureFailures();
    compactFailures();
    if (hasNew) {
      console.log("[e2e] 📚 Check docs/e2e-failures.md for new failure patterns");
    }
  } catch (err) {
    console.error("[e2e] warning: could not update failure knowledge base:", err.message);
  }
}

process.exit(status ? 1 : 0);
