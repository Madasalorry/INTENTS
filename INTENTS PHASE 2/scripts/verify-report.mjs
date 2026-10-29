import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { fileReport, hideReported } from "../src/lib/intents-safety.ts";

const db = new PGlite();
for (const file of ["0002_intents.sql", "0003_filters.sql", "0004_reports.sql", "0006_profile.sql"]) {
  await db.exec(readFileSync(new URL(`../migrations/${file}`, import.meta.url), "utf8"));
}
await db.exec(`
  insert into profiles (user_id, display_name, age, city, intent) values
    ('a', 'A', 30, 'London', 'serious'),
    ('b', 'B', 30, 'London', 'serious');
  insert into token_accounts (user_id, balance, daily_spend, day_key) values
    ('a', 5, 5, '2026-10-18'),
    ('b', 10, 0, '2026-10-18');
  insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at) values
    ('int-ba', 'b', 'a', 'strong', 5, 'pending', now() + interval '7 days');
  insert into matches (id, user_a_id, user_b_id, level_a, level_b, active) values
    ('match-ab', 'b', 'a', 'strong', 'standard', true);
  insert into messages (id, match_id, sender_id, body) values
    ('msg-1', 'match-ab', 'b', 'hey');
`);
const query = async (text, params = []) => (await db.query(text, params)).rows;
const filed = await fileReport(query, "a", "b", "Harassment", "Kept asking after I said no", {
  level: "strong",
  messages: [{ sender_id: "b", body: "hey" }],
});
const hidden = await hideReported(query, "a", "b");
const row = (await query(`select reason, context from reports where id = $1`, [filed.report_id]))[0];
const context = typeof row.context === "string" ? JSON.parse(row.context) : row.context;
const interest = (await query(`select status from interests where id = 'int-ba'`))[0].status;
const active = (await query(`select active from matches where id = 'match-ab'`))[0].active;
const blocks = (await query(`select blocker_id from blocks`)).length;
const balance = Number((await query(`select balance from token_accounts where user_id = 'b'`))[0].balance);
const report = { filed, hidden, note: context.note, level: context.level, messages: context.messages.length, interest, active, blocks, balance };
console.log(JSON.stringify(report, null, 2));
if (!filed.ok || filed.notified !== false || hidden.refunded !== false || context.level !== "strong" || interest !== "dismissed" || active !== false || blocks !== 0 || balance !== 10) {
  process.exit(1);
}
