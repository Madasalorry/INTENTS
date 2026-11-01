#!/usr/bin/env node
/**
 * End of the beta (docs/demo/RETENTION.md). Two steps, each a dry run unless you add --yes --exported:
 *
 *   npm run beta:close -- anonymise-events    every person's id in the event log becomes an irreversible
 *                                              token. Counts, funnels and the tester count are unchanged.
 *   npm run beta:close -- delete-accounts     deletes every tester account (yours too), one by one.
 *
 * Export the dashboard first (/admin/metrics.csv, and the events CSV with aliases): this cannot be undone.
 * Needs DATABASE_URL.
 */
import pg from "pg";
import { anonymiseAllEvents, deleteAllTesterAccounts } from "../src/lib/intents-retention.ts";

const args = process.argv.slice(2);
const step = args.find((a) => !a.startsWith("--"));
const really = args.includes("--yes") && args.includes("--exported");
if (!["anonymise-events", "delete-accounts"].includes(step)) {
  console.error("Usage: npm run beta:close -- <anonymise-events|delete-accounts> [--yes --exported]");
  process.exit(2);
}
if (args.includes("--yes") && !args.includes("--exported")) {
  console.error("[beta-close] --yes also needs --exported, to confirm you have exported the figures. Nothing changed.");
  process.exit(2);
}
if (!process.env.DATABASE_URL) {
  console.error("[beta-close] DATABASE_URL is not set. Nothing changed.");
  process.exit(2);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const query = async (text, params) => (await client.query(text, params)).rows;
const db = { query, transaction: (fn) => fn({ query }) };
let code = 0;
try {
  await client.query("begin");
  const result = step === "anonymise-events" ? await anonymiseAllEvents(db) : await deleteAllTesterAccounts(db);
  if (really) {
    await client.query("commit");
    console.log(`[beta-close] Done: ${JSON.stringify(result)}`);
  } else {
    await client.query("rollback");
    console.log(`[beta-close] DRY RUN, nothing changed: this would do ${JSON.stringify(result)}.\nTo do it: add --yes --exported (after exporting the figures).`);
  }
} catch (err) {
  await client.query("rollback").catch(() => undefined);
  console.error(`[beta-close] Failed, nothing changed: ${err.message}`);
  code = 1;
} finally {
  await client.end();
}
process.exit(code);
