import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { allocateInterest, expireDue } from "../src/lib/intents-allocate.ts";

const db = new PGlite();
await db.exec(readFileSync(new URL("../migrations/0002_intents.sql", import.meta.url), "utf8"));
await db.exec(`
  insert into profiles (user_id, display_name, age, city, intent)
  values ('sender-a', 'Alex', 29, 'London', 'serious');
  insert into token_accounts (user_id, balance, daily_spend, day_key)
  values ('sender-a', 10, 0, '2026-10-18');
`);

const query = async (text, params = []) => (await db.query(text, params)).rows;
const sent = new Date("2026-10-18T12:00:00Z");
const first = await allocateInterest(query, "sender-a", "sample-jordan", "strong", sent);
await query(
  `update interests set expires_at = $2 where id = $1`,
  [first.interest_id, "2026-10-20T00:00:00Z"],
);
const before = (await query("select balance, daily_spend from token_accounts where user_id = $1", ["sender-a"]))[0];
const expired = await expireDue(query, new Date("2026-10-25T00:00:00Z"));
const again = await expireDue(query, new Date("2026-10-25T00:00:01Z"));
const after = (await query("select balance, daily_spend from token_accounts where user_id = $1", ["sender-a"]))[0];
const againSend = await allocateInterest(query, "sender-a", "sample-jordan", "standard", new Date("2026-10-25T00:00:02Z"));

const report = {
  first_cost: first.ok ? first.cost : first,
  before,
  expired,
  again,
  after,
  again_send: againSend.ok ? againSend.code : againSend,
};
console.log(JSON.stringify(report, null, 2));
if (
  !first.ok ||
  Number(before.balance) !== 5 ||
  Number(before.daily_spend) !== 5 ||
  expired.length !== 1 ||
  expired[0].refunded !== 5 ||
  again.length !== 0 ||
  Number(after.balance) !== 10 ||
  Number(after.daily_spend) !== 5 ||
  !againSend.ok
) {
  process.exit(1);
}
