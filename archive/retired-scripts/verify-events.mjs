import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { allocateInterest, expireDue } from "../src/lib/intents-allocate.ts";

const db = new PGlite();
for (const file of ["0002_intents.sql", "0003_filters.sql", "0004_reports.sql", "0005_events.sql"]) {
  await db.exec(readFileSync(new URL(`../migrations/${file}`, import.meta.url), "utf8"));
}
await db.exec(`
  insert into profiles (user_id, display_name, age, city, intent)
  values ('a', 'A', 30, 'London', 'serious'), ('b', 'B', 30, 'London', 'serious');
  insert into token_accounts (user_id, balance, daily_spend, day_key)
  values ('a', 10, 0, '2026-10-18'), ('b', 10, 0, '2026-10-18');
`);
const query = async (text, params = []) => (await db.query(text, params)).rows;
const sent = await allocateInterest(query, "a", "b", "standard", new Date("2026-10-18T12:00:00Z"));
const again = await allocateInterest(query, "a", "b", "high", new Date("2026-10-18T12:01:00Z"));
await db.exec(`update interests set expires_at = '2026-10-01T00:00:00Z' where sender_id = 'a'`);
const expired = await expireDue(query, new Date("2026-10-18T12:02:00Z"));
const names = (await query(`select name from events order by created_at`)).map((row) => row.name);
const received = (await query(`select props from events where name = 'interest_received'`))[0].props;
const balance = Number((await query(`select balance from token_accounts where user_id = 'a'`))[0].balance);
const leaked = received.balance_after != null || received.cost != null;
const report = { sent: sent.code, again: again.error, expired: expired.length, names, balance, leaked };
console.log(JSON.stringify(report, null, 2));
const need = ["tokens_spent", "interest_sent", "interest_received", "interest_expired", "tokens_refunded"];
if (sent.code !== 201 || again.error !== "active_interest_exists" || expired.length !== 1 || balance !== 10 || leaked) {
  process.exit(1);
}
if (need.some((name) => !names.includes(name))) process.exit(1);
