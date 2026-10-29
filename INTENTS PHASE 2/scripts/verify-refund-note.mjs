import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { refundNote } from "../src/lib/intents-notices.ts";

const text = refundNote("Jordan", 5);
if (!text.includes("Jordan") || !text.includes("5") || /ignor|saw|reject/i.test(text)) process.exit(1);

const db = new PGlite();
for (const file of ["0002_intents.sql", "0005_events.sql", "0007_notices.sql"]) {
  await db.exec(readFileSync(new URL(`../migrations/${file}`, import.meta.url), "utf8"));
}
await db.exec(`
  insert into events (id, name, user_id, props) values
    ('evt-refund', 'tokens_refunded', 'a', '{"profile_id":"sample-jordan","amount_refunded":5}'),
    ('evt-block', 'block', 'a', '{"context":"interest"}');
`);
const unseen = async () =>
  (
    await db.query(`
      select e.id from events e
      where e.user_id = 'a' and e.name = 'tokens_refunded'
        and not exists (select 1 from seen_notices s where s.user_id = e.user_id and s.event_id = e.id)
    `)
  ).rows;
const before = await unseen();
await db.exec(`insert into seen_notices (user_id, event_id) values ('a', 'evt-refund')`);
const after = await unseen();
const kept = (await db.query(`select id from events where id = 'evt-refund'`)).rows.length;
const report = { text, before: before.length, after: after.length, kept };
console.log(JSON.stringify(report, null, 2));
if (before.length !== 1 || after.length !== 0 || kept !== 1) process.exit(1);
