import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { allocateInterest, expireDue } from "../src/lib/intents-allocate.ts";
import { unmatchPair } from "../src/lib/intents-unmatch.ts";

const db = new PGlite();
for (const file of ["0002_intents.sql", "0003_filters.sql", "0004_reports.sql", "0005_events.sql"]) {
  await db.exec(readFileSync(new URL(`../migrations/${file}`, import.meta.url), "utf8"));
}
await db.exec(`
  insert into profiles (user_id, display_name, age, city, intent) values
    ('a', 'A', 30, 'London', 'serious'),
    ('b', 'B', 30, 'London', 'serious');
  insert into token_accounts (user_id, balance, daily_spend, day_key) values
    ('a', 5, 5, '2026-10-18'),
    ('b', 9, 1, '2026-10-18');
  insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at) values
    ('int-ab', 'a', 'b', 'strong', 5, 'matched', now() - interval '8 days'),
    ('int-ba', 'b', 'a', 'standard', 1, 'matched', now() - interval '8 days');
  insert into matches (id, user_a_id, user_b_id, level_a, level_b) values
    ('match-ab', 'a', 'b', 'strong', 'standard');
  insert into messages (id, match_id, sender_id, body) values
    ('msg-1', 'match-ab', 'a', 'hello');
`);
const query = async (text, params = []) => (await db.query(text, params)).rows;
const closed = await unmatchPair(query, "a", "match-ab");
await query(`insert into events (id, name, user_id, props) values ('evt-un', 'unmatch', 'a', $1::jsonb)`, [
  JSON.stringify({ match_id: "match-ab", user_id: "a", initiated_by: "a" }),
]);
const expired = await expireDue(query, new Date());
const again = await allocateInterest(query, "a", "b", "standard", new Date());
const balance = Number((await query(`select balance from token_accounts where user_id = 'a'`))[0].balance);
const active = (await query(`select active from matches where id = 'match-ab'`))[0].active;
const status = (await query(`select status from interests where id = 'int-ab'`))[0].status;
const visible = await query(
  `select id from matches where id = 'match-ab' and active and (user_a_id = 'b' or user_b_id = 'b')`,
);
const report = { expired: expired.length, again: again.error, balance, active, status, visible: visible.length };
console.log(JSON.stringify(report, null, 2));
if (
  !closed.ok ||
  closed.refunded !== false ||
  expired.length !== 0 ||
  again.error !== "unmatched_pair" ||
  balance !== 5 ||
  active !== false ||
  status !== "unmatched" ||
  visible.length !== 0
) {
  process.exit(1);
}
