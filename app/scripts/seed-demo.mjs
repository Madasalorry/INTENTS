#!/usr/bin/env node
/**
 * Demo Stage C2: load the demo population into DATABASE_URL.
 *
 *   npm run seed:demo            insert or update demo-1 … demo-24
 *   npm run seed:demo -- --reset delete demo-* rows (real users' own profiles are never touched)
 *   DEMO_MODE=true npm run seed:demo -- --reset --force-real-users
 *                                reset even though real testers have rows pointing at demo profiles
 *                                (testing builds only; their tokens spent today on them are given back)
 *
 * Settings and profiles: seed/demo.config.json. Run `npm run db:migrate` first.
 * Dev-user mode (`npm run dev`) uses an in-memory database and is not seeded.
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import pg from "pg";
import { ResetRefused, resetDemo, seedDemo } from "./seed-demo-lib.mjs";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("[seed-demo] DATABASE_URL is not set. Nothing seeded.");
  process.exit(1);
}

const configPath = join(dirname(fileURLToPath(import.meta.url)), "..", "seed", "demo.config.json");
const reset = process.argv.includes("--reset");
const force = process.argv.includes("--force-real-users");
const demoMode = process.env.DEMO_MODE?.trim() === "true";

const client = new pg.Client({ connectionString: databaseUrl });
await client.connect();
const query = async (text, params) => (await client.query(text, params)).rows;
try {
  await client.query("begin");
  if (reset) {
    const { removed, impact, restored } = await resetDemo(query, { force, demoMode });
    console.log(`[seed-demo] removed ${removed} demo-* profiles and their rows (events kept).`);
    if (Object.keys(impact).length > 0) {
      console.log(`[seed-demo] also removed real testers' rows: ${JSON.stringify(impact)}`);
      const total = restored.reduce((sum, row) => sum + row.amount, 0);
      console.log(`[seed-demo] gave back ${total} token(s) spent today to ${restored.length} tester(s).`);
    }
  } else {
    const config = JSON.parse(await readFile(configPath, "utf8"));
    const n = await seedDemo(query, config);
    console.log(`[seed-demo] ${n} demo profiles around ${config.centre} are in place.`);
  }
  await client.query("commit");
} catch (err) {
  await client.query("rollback");
  console.error(`[seed-demo] ${err instanceof ResetRefused ? "refused" : "failed"}, nothing changed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
