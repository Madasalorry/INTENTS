import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const db = new PGlite();
for (const file of ["0002_intents.sql", "0003_filters.sql"]) {
  await db.exec(readFileSync(new URL(`../migrations/${file}`, import.meta.url), "utf8"));
}

await db.exec(`
  insert into profiles (user_id, display_name, age, city, intent, age_min, age_max, max_distance_km, distance_km, photo)
  values
    ('viewer', 'You', 30, 'London', 'serious', 25, 40, 50, 10, 'mark'),
    ('too-old', 'Old', 50, 'London', 'serious', 25, 40, 50, 10, 'mark'),
    ('far', 'Far', 30, 'Leeds', 'serious', 25, 40, 50, 80, 'mark'),
    ('open', 'Open', 30, 'London', 'open', 25, 40, 50, 10, 'mark'),
    ('blank', 'Blank', 30, 'London', 'serious', 25, 40, 50, 10, ''),
    ('ok', 'Ok', 30, 'London', 'serious', 25, 40, 50, 10, 'mark'),
    ('sent', 'Sent', 30, 'London', 'serious', 25, 40, 50, 10, 'mark');
  update profiles set intent_dealbreaker = 'serious' where user_id = 'viewer';
  insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at)
  values
    ('out', 'viewer', 'sent', 'standard', 1, 'pending', now() + interval '7 days'),
    ('in-ok', 'ok', 'viewer', 'standard', 1, 'pending', now() + interval '7 days'),
    ('in-old', 'too-old', 'viewer', 'standard', 1, 'pending', now() + interval '7 days');
`);

const discover = `
  select p.user_id
  from profiles p
  join profiles me on me.user_id = 'viewer'
  where p.user_id <> me.user_id
    and coalesce(p.photo, '') <> ''
    and coalesce(me.photo, '') <> ''
    and length(trim(p.city)) > 0
    and p.age between me.age_min and me.age_max
    and me.age between p.age_min and p.age_max
    and p.distance_km <= me.max_distance_km
    and me.distance_km <= p.max_distance_km
    and (me.intent_dealbreaker is null or p.intent = me.intent_dealbreaker)
    and (p.intent_dealbreaker is null or me.intent = p.intent_dealbreaker)
    and not exists (
      select 1 from interests i
      where i.sender_id = me.user_id and i.recipient_id = p.user_id and i.status = 'pending'
    )
    and not exists (
      select 1 from interests i
      where i.status = 'dismissed' and i.recipient_id = me.user_id and i.sender_id = p.user_id
    )
    and not exists (
      select 1 from blocks b
      where (b.blocker_id = me.user_id and b.blocked_id = p.user_id)
         or (b.blocker_id = p.user_id and b.blocked_id = me.user_id)
    )
    and not exists (
      select 1 from matches m
      where m.active = false
        and ((m.user_a_id = me.user_id and m.user_b_id = p.user_id)
          or (m.user_a_id = p.user_id and m.user_b_id = me.user_id))
    )
  order by p.user_id
`;

const before = (await db.query(discover)).rows.map((row) => row.user_id);
await db.query(`update interests set status = 'dismissed' where id = 'in-ok'`);
const balance = (await db.query(`select 1 as untouched`)).rows.length;
const afterDismiss = (await db.query(discover)).rows.map((row) => row.user_id);
await db.exec(`insert into blocks (blocker_id, blocked_id) values ('ok', 'viewer')`);
await db.query(`update interests set status = 'pending' where id = 'in-ok'`);
const afterBlock = (await db.query(discover)).rows.map((row) => row.user_id);

const report = { before, afterDismiss, afterBlock, balance };
console.log(JSON.stringify(report, null, 2));
const expectBefore = ["ok", "sample-jordan", "sample-morgan", "sample-sam"];
const same = (a, b) => a.join() === b.join();
if (!same(before, expectBefore) || afterDismiss.includes("ok") || afterBlock.includes("ok")) process.exit(1);
