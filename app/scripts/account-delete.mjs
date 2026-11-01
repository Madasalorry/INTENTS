#!/usr/bin/env node
/**
 * Delete one person on request (docs/demo/RETENTION.md).
 *
 *   npm run account:delete -- <user id or email>          dry run: shows what would be removed
 *   npm run account:delete -- <user id or email> --yes    does it
 *
 * Needs DATABASE_URL. One transaction: either everything goes or nothing changes. The dry run
 * performs the real deletion and rolls it back, so the counts are exactly what --yes will do.
 */
import pg from "pg";
import { deleteAccount } from "../src/lib/intents-retention.ts";

const args = process.argv.slice(2);
const yes = args.includes("--yes");
const who = args.find((a) => !a.startsWith("--"));
if (!who) {
  console.error("Usage: npm run account:delete -- <user id or email> [--yes]");
  process.exit(2);
}
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("[account-delete] DATABASE_URL is not set. Nothing changed.");
  process.exit(2);
}

const client = new pg.Client({ connectionString: databaseUrl });
await client.connect();
const query = async (text, params) => (await client.query(text, params)).rows;
// One outer transaction, so the dry run can roll the whole thing back.
const db = { query, transaction: (fn) => fn({ query }) };
let code = 0;
try {
  const byEmail = who.includes("@");
  const found = byEmail ? await query(`select id from "user" where lower(email) = lower($1)`, [who]) : [{ id: who }];
  const userId = found[0]?.id;
  if (!userId) {
    console.error(`[account-delete] No account with that email. Nothing changed.`);
    process.exit(1);
  }
  await client.query("begin");
  const result = await deleteAccount(db, userId);
  if (!result.ok) {
    await client.query("rollback");
    console.error("[account-delete] No such account. Nothing changed.");
    process.exit(1);
  }
  const lines = Object.entries(result.counts).map(([k, v]) => `  ${k.replace(/_/g, " ")}: ${v}`).join("\n");
  if (yes) {
    await client.query("commit");
    console.log(`[account-delete] Deleted. Their id in the event log is now ${result.token}.\n${lines}`);
    console.log("\nStill holding copies, which this cannot reach: Neon's history (until its window passes), the mail provider's logs, and any CSV files you downloaded earlier.");
  } else {
    await client.query("rollback");
    console.log(`[account-delete] DRY RUN. Nothing was changed. Run again with --yes to delete.\nThis would remove or change:\n${lines}`);
  }
} catch (err) {
  await client.query("rollback").catch(() => undefined);
  console.error(`[account-delete] Failed, nothing changed: ${err.message}`);
  code = 1;
} finally {
  await client.end();
}
process.exit(code);
