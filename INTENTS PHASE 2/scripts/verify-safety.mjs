import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { blockPair, fileReport } from "../src/lib/intents-safety.ts";

const db = new PGlite();
for (const file of ["0002_intents.sql", "0003_filters.sql", "0004_reports.sql"]) {
  await db.exec(readFileSync(new URL(`../migrations/${file}`, import.meta.url), "utf8"));
}
await db.exec(`
  insert into profiles (user_id, display_name, age, city, intent)
  values ('a', 'A', 30, 'London', 'serious'), ('b', 'B', 30, 'London', 'serious');
  insert into token_accounts (user_id, balance, daily_spend, day_key)
  values ('a', 5, 5, '2026-10-18'), ('b', 9, 1, '2026-10-18');
  insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at)
  values ('int-ab', 'a', 'b', 'strong', 5, 'pending', now() + interval '7 days');
  insert into matches (id, user_a_id, user_b_id, level_a, level_b)
  values ('match-ab', 'a', 'b', 'strong', 'standard');
`);
await db.exec(`insert into messages (id, match_id, sender_id, body) values ('msg-1', 'match-ab', 'a', 'answer me')`);
const query = async (text, params = []) => (await db.query(text, params)).rows;

const rejected = await fileReport(query, "b", "a", "Uncomfortable");
const reported = await fileReport(query, "b", "a", "Harassment", "Kept pushing.", {
  level: "strong",
  messages: [{ sender_id: "a", body: "answer me" }],
});
const stillPending = (await query(`select status from interests where id = 'int-ab'`))[0].status;
const blocked = await blockPair(query, "b", "a");
const again = await blockPair(query, "b", "a");
const interest = (await query(`select status from interests where id = 'int-ab'`))[0].status;
const match = (await query(`select active from matches where id = 'match-ab'`))[0].active;
const balance = (await query(`select balance from token_accounts where user_id = 'a'`))[0].balance;
const stored = await query(`select reason, context from reports`);
const detail = JSON.parse(stored[0].context);
const report = {
  rejected: rejected.error,
  reported,
  stillPending,
  blocked,
  again: again.ok,
  interest,
  match,
  balance,
  detail,
};
console.log(JSON.stringify(report, null, 2));
if (
  rejected.ok ||
  !reported.ok ||
  reported.notified !== false ||
  stillPending !== "pending" ||
  detail.level !== "strong" ||
  detail.note !== "Kept pushing." ||
  detail.messages[0].body !== "answer me" ||
  !blocked.ok ||
  blocked.notified !== false ||
  blocked.refunded !== false ||
  interest !== "blocked_closed" ||
  match !== false ||
  Number(balance) !== 5
) {
  process.exit(1);
}
