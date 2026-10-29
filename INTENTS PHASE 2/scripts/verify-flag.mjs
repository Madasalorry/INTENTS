import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const db = new PGlite();
for (const file of ["0002_intents.sql", "0005_events.sql", "0009_flags.sql"]) {
  await db.exec(readFileSync(new URL(`../migrations/${file}`, import.meta.url), "utf8"));
}
await db.exec(`
  insert into matches (id, user_a_id, user_b_id, level_a, level_b, active)
  values ('m', 'a', 'b', 'strong', 'standard', true);
  insert into messages (id, match_id, sender_id, body) values ('msg', 'm', 'b', 'stop messaging me');
`);
const query = async (text, params = []) => (await db.query(text, params)).rows;
const row = (await query(`select sender_id, body from messages where id = 'msg'`))[0];
const own = row.sender_id === "a";
await query(
  `insert into message_flags (id, match_id, message_id, reporter_id, sender_id, body)
   values ('f', 'm', 'msg', 'a', $1, $2) on conflict do nothing`,
  [row.sender_id, row.body],
);
const again = await query(
  `insert into message_flags (id, match_id, message_id, reporter_id, sender_id, body)
   values ('f2', 'm', 'msg', 'a', $1, $2) on conflict (reporter_id, message_id) do nothing returning id`,
  [row.sender_id, row.body],
);
const active = (await query(`select active from matches where id = 'm'`))[0].active;
const flags = (await query(`select id from message_flags`)).length;
const report = { own, again: again.length, active, flags };
console.log(JSON.stringify(report, null, 2));
if (own || again.length !== 0 || active !== true || flags !== 1) process.exit(1);
