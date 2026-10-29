import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { allocateInterest } from "../src/lib/intents-allocate.ts";

const db = new PGlite();
const schema = readFileSync(new URL("../migrations/0002_intents.sql", import.meta.url), "utf8");
await db.exec(schema);
await db.exec(`
  insert into profiles (user_id, display_name, age, city, intent)
  values ('sender-a', 'Alex', 29, 'London', 'serious');
  insert into token_accounts (user_id, balance, daily_spend, day_key)
  values ('sender-a', 10, 0, '2026-10-18');
`);

const query = async (text, params = []) => {
  const result = await db.query(text, params);
  return result.rows;
};

const first = await allocateInterest(query, "sender-a", "sample-jordan", "standard", new Date("2026-10-18T12:00:00Z"));
const second = await allocateInterest(query, "sender-a", "sample-jordan", "high", new Date("2026-10-18T12:00:01Z"));
const account = await query("select balance, daily_spend from token_accounts where user_id = $1", ["sender-a"]);

const report = {
  first: first.ok ? { code: first.code, cost: first.cost, balance_after: first.balance_after } : first,
  second: second.ok ? second : { code: second.code, error: second.error },
  account: account[0],
};
console.log(JSON.stringify(report, null, 2));
if (!first.ok || first.code !== 201 || second.ok || second.code !== 409 || Number(account[0].balance) !== 9) {
  process.exit(1);
}
