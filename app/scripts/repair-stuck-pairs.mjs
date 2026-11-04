#!/usr/bin/env node
/**
 * Turn pairs stuck by the old simultaneous-send race into the one match docs/13 describes.
 *
 *   npm run pairs:repair           dry run: lists the pairs it would match, changes nothing
 *   npm run pairs:repair -- --yes  does it
 *
 * Needs DATABASE_URL. Nothing is spent, refunded or deleted: both spends stand. Pairs that already have a
 * match, or have a block or report between them, are left alone. Safe to run again.
 */
import pg from "pg";
import { findStuckPairs, repairStuckPairs } from "../src/lib/intents-repair.ts";

const yes = process.argv.includes("--yes");
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("[pairs-repair] DATABASE_URL is not set. Nothing changed.");
  process.exit(2);
}
const client = new pg.Client({ connectionString: databaseUrl });
await client.connect();
const query = async (text, params) => (await client.query(text, params)).rows;
let code = 0;
try {
  if (!yes) {
    const pairs = await findStuckPairs(query);
    console.log(`[pairs-repair] DRY RUN. Nothing was changed. ${pairs.length} stuck pair(s).`);
    for (const p of pairs) console.log(`  ${p.user_a_id} (${p.level_a}) <-> ${p.user_b_id} (${p.level_b})`);
    if (pairs.length > 0) console.log("Run again with --yes to match them.");
  } else {
    // One transaction per pair, each on its own connection checked out from a pool.
    const pool = new pg.Pool({ connectionString: databaseUrl, max: 2 });
    const db = {
      query: async (text, params) => (await pool.query(text, params)).rows,
      transaction: async (fn) => {
        const c = await pool.connect();
        try {
          await c.query("begin");
          const out = await fn({ query: async (text, params) => (await c.query(text, params)).rows });
          await c.query("commit");
          return out;
        } catch (err) {
          await c.query("rollback").catch(() => undefined);
          throw err;
        } finally {
          c.release();
        }
      },
    };
    const repaired = await repairStuckPairs(db);
    console.log(`[pairs-repair] Matched ${repaired.length} pair(s).`);
    for (const r of repaired) console.log(`  ${r.user_a_id} (${r.level_a}) <-> ${r.user_b_id} (${r.level_b})  ${r.match_id}`);
    await pool.end();
  }
} catch (err) {
  console.error(`[pairs-repair] Failed: ${err.message}`);
  code = 1;
} finally {
  await client.end();
}
process.exit(code);
