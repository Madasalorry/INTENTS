#!/usr/bin/env node
/**
 * Demo Stage C2: load the demo population into DATABASE_URL.
 *
 *   npm run seed:demo            insert or update demo-1 … demo-24
 *   npm run seed:demo -- --reset delete demo-* rows (real users are never touched)
 *
 * Settings and profiles: seed/demo.config.json. Run `npm run db:migrate` first.
 * Dev-user mode (`npm run dev`) uses an in-memory database and is not seeded.
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import pg from "pg";
import { resetDemo, seedDemo } from "./seed-demo-lib.mjs";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("[seed-demo] DATABASE_URL is not set. Nothing seeded.");
  process.exit(1);
}

const configPath = join(dirname(fileURLToPath(import.meta.url)), "..", "seed", "demo.config.json");
const reset = process.argv.includes("--reset");

const client = new pg.Client({ connectionString: databaseUrl });
await client.connect();
const query = async (text, params) => (await client.query(text, params)).rows;
try {
  await client.query("begin");
  if (reset) {
    await resetDemo(query);
    console.log("[seed-demo] removed demo-* profiles and their rows (events kept).");
  } else {
    const config = JSON.parse(await readFile(configPath, "utf8"));
    const n = await seedDemo(query, config);
    console.log(`[seed-demo] ${n} demo profiles around ${config.centre} are in place.`);
  }
  await client.query("commit");
} catch (err) {
  await client.query("rollback");
  console.error(`[seed-demo] failed, nothing changed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
