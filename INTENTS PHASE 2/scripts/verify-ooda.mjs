import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { allocateInterest } from "../src/lib/intents-allocate.ts";
import { oodaFromEvents } from "../src/lib/intents-ooda.ts";

const db = new PGlite();
for (const file of ["0002_intents.sql", "0003_filters.sql", "0004_reports.sql", "0005_events.sql"]) {
  await db.exec(readFileSync(new URL(`../migrations/${file}`, import.meta.url), "utf8"));
}
await db.exec(`
  insert into profiles (user_id, display_name, age, city, intent) values
    ('a', 'A', 30, 'London', 'serious'),
    ('b', 'B', 30, 'London', 'serious'),
    ('c', 'C', 30, 'London', 'serious');
  insert into token_accounts (user_id, balance, daily_spend, day_key) values
    ('a', 10, 0, '2026-10-18'),
    ('b', 10, 0, '2026-10-18'),
    ('c', 10, 0, '2026-10-18');
`);
const query = async (text, params = []) => (await db.query(text, params)).rows;
const standard = await allocateInterest(query, "a", "b", "standard", new Date("2026-10-18T12:00:00Z"));
const strong = await allocateInterest(query, "a", "c", "strong", new Date("2026-10-18T12:01:00Z"));
await query(
  `insert into events (id, name, user_id, props) values ($1, 'interest_reciprocated', 'c', $2::jsonb)`,
  [
    "evt-back",
    JSON.stringify({
      original_interest_id: strong.interest_id,
      reciprocal_level: "standard",
      recipient_id: "c",
    }),
  ],
);
await query(
  `insert into events (id, name, user_id, props) values
    ('evt-open', 'interest_opened', 'c', $1::jsonb),
    ('evt-dismiss', 'interest_dismissed', 'b', $2::jsonb)`,
  [
    JSON.stringify({ interest_id: strong.interest_id, level: "strong" }),
    JSON.stringify({ interest_id: standard.interest_id, level: "standard" }),
  ],
);

const rows = await query(`select name, props from events order by created_at`);
const report = oodaFromEvents(rows);
console.log(JSON.stringify(report, null, 2));
const observe = report.observe;
if (
  observe.level_distribution.standard !== 1 ||
  observe.level_distribution.strong !== 1 ||
  observe.reciprocation_rate_by_level.strong !== 1 ||
  observe.reciprocation_rate_by_level.standard !== 0 ||
  observe.dismiss_rate_by_level.standard !== 1 ||
  observe.open_rate_by_level.strong !== 1 ||
  observe.avg_tokens_per_sender !== 6 ||
  !report.orient.levels_differentiated ||
  report.orient.only_standard
) {
  process.exit(1);
}
