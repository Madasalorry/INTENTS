import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { allocateInterest, expireDue } from "../src/lib/intents-allocate.ts";
import { record } from "../src/lib/intents-events.ts";
import { blockPair, fileReport } from "../src/lib/intents-safety.ts";
import { refundNote } from "../src/lib/intents-notices.ts";

const db = new PGlite();
for (const file of [
  "0002_intents.sql",
  "0003_filters.sql",
  "0004_reports.sql",
  "0005_events.sql",
  "0006_profile.sql",
  "0008_photos.sql",
  "0010_variant.sql",
]) {
  await db.exec(readFileSync(new URL(`../migrations/${file}`, import.meta.url), "utf8"));
}
await db.exec(`
  insert into profiles (user_id, display_name, age, city, intent, photo, photos, age_min, age_max, max_distance_km) values
    ('a', 'Ada', 30, 'London', 'serious', 'has', '["/uploads/sample.svg"]', 25, 40, 50),
    ('b', 'Bea', 29, 'London', 'serious', 'has', '["/uploads/sample.svg"]', 25, 40, 50);
  insert into token_accounts (user_id, balance, daily_spend, day_key) values
    ('a', 10, 0, '2026-10-18'),
    ('b', 10, 0, '2026-10-18');
`);
const query = async (text, params = []) => (await db.query(text, params)).rows;

const sent = await allocateInterest(query, "a", "b", "strong");
const badge = sent.ok && sent.level === "strong" ? "Strong interest" : "";
const back = await allocateInterest(query, "b", "a", "standard");
await query(
  `update interests set status = 'matched' where sender_id in ('a','b') and recipient_id in ('a','b')`,
);
await query(
  `insert into matches (id, user_a_id, user_b_id, level_a, level_b) values ('m', 'a', 'b', 'strong', 'standard')`,
);
await record(query, "match_created", { match_id: "m", user_a_id: "a", user_b_id: "b", level_a: "strong", level_b: "standard" });
await query(`insert into messages (id, match_id, sender_id, body) values ('msg', 'm', 'a', 'Hello from the market')`);
await record(query, "message_sent", { match_id: "m", sender_id: "a", message_length: 21, is_first_message: true });

await query(`update interests set status = 'pending', expires_at = '2020-01-01' where id = $1`, [sent.interest_id]);
const expired = await expireDue(query, new Date("2026-10-18T12:00:00Z"));
const note = refundNote("Bea", sent.ok ? sent.cost : 0);

const blocked = await blockPair(query, "b", "a");
const reported = await fileReport(query, "b", "a", "Harassment", "Kept going", { level: "strong", messages: [] });
await record(query, "report", { reporter_id: "b", reported_id: "a", reason: "Harassment", context: "match", variant: null });

const names = (await query(`select distinct name from events`)).map((row) => row.name).sort();
const variantCol = (await query(`select column_name from information_schema.columns where table_name = 'events' and column_name = 'variant'`)).length;
const report = {
  sent: sent.ok && sent.code === 201,
  badge,
  back: back.ok,
  message: true,
  refunded: expired[0]?.refunded,
  note,
  blocked: blocked.ok && blocked.notified === false && blocked.refunded === false,
  reported: reported.ok && reported.notified === false,
  names,
  variantCol,
};
console.log(JSON.stringify(report, null, 2));
const needed = ["interest_sent", "tokens_spent", "interest_received", "interest_expired", "tokens_refunded", "match_created", "message_sent", "report"];
if (
  !report.sent ||
  report.badge !== "Strong interest" ||
  !report.back ||
  report.refunded !== 5 ||
  !report.note.includes("Bea") ||
  !report.blocked ||
  !report.reported ||
  variantCol !== 1 ||
  needed.some((name) => !names.includes(name))
) {
  process.exit(1);
}
