// Who is visible where, for every state a pair of people can be in. Uses the real Discover and
// Inbox queries (src/lib/intents-discover.ts) on an in-memory PGLite with every migration. The
// Chat condition is the WHERE clause of listMatches (src/lib/intents.functions.ts): an active
// match with the viewer and no block. A person with a match, active or ended, is never in Discover:
// an active match is in Chat, and one match per pair is final (matches_one_per_pair).
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { discoverRows, inboxRows } from "../src/lib/intents-discover.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let db;
const query = async (text, params) => (await db.query(text, params)).rows;
const sql = { query };

const CHAT_SQL = `select m.id from matches m
  where m.active and (m.user_a_id = $1 or m.user_b_id = $1)
    and not exists (
      select 1 from blocks b
      where (b.blocker_id = m.user_a_id and b.blocked_id = m.user_b_id)
         or (b.blocker_id = m.user_b_id and b.blocked_id = m.user_a_id))`;

before(async () => {
  db = new PGlite();
  for (const f of readdirSync(join(ROOT, "migrations")).filter((x) => x.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(ROOT, "migrations", f), "utf8"));
  }
  // me, sam (the person under test) and kim (a control with no relationship to me).
  for (const id of ["me", "sam", "kim"]) {
    await query(
      `insert into profiles (user_id, display_name, age, city, distance_km, intent, photos, photo, age_min, age_max, max_distance_km)
       values ($1,$1,30,'London',5,'dating','["x"]'::jsonb,'has',20,45,50)`,
      [id],
    );
  }
});
after(async () => db.close());

async function reset() {
  for (const table of ["messages", "matches", "interests", "blocks", "passes", "reports"]) {
    await query(`delete from ${table}`);
  }
}
const interest = (sender, recipient, status) =>
  query(
    `insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at)
     values ($1,$2,$3,'standard',1,$4, now() + interval '7 days')`,
    [`i-${sender}-${recipient}`, sender, recipient, status],
  );
const match = (a, b, active = true) =>
  query(
    `insert into matches (id, user_a_id, user_b_id, level_a, level_b, active) values ('m1',$1,$2,'standard','standard',$3)`,
    [a, b, active],
  );

// [state, setup, in Discover, in Inbox, in Chat]
const STATES = [
  ["Sam sent me interest (pending)", () => interest("sam", "me", "pending"), false, true, false],
  ["I sent Sam interest (pending)", () => interest("me", "sam", "pending"), false, false, false],
  ["matched (Sam is user_a)", async () => { await interest("sam", "me", "matched"); await interest("me", "sam", "matched"); await match("sam", "me"); }, false, false, true],
  ["matched (I am user_a)", async () => { await interest("sam", "me", "matched"); await interest("me", "sam", "matched"); await match("me", "sam"); }, false, false, true],
  ["unmatched (match ended)", async () => { await interest("sam", "me", "unmatched"); await interest("me", "sam", "unmatched"); await match("sam", "me", false); }, false, false, false],
  ["I dismissed Sam's interest", () => interest("sam", "me", "dismissed"), false, false, false],
  ["I passed Sam in Discover", () => query(`insert into passes (user_id, passed_id) values ('me','sam')`), false, false, false],
  ["I blocked Sam", async () => { await interest("sam", "me", "blocked_closed"); await query(`insert into blocks (blocker_id, blocked_id) values ('me','sam')`); }, false, false, false],
  // Decided 2026-11-01 (docs/demo/DISMISSED_EXPIRED_OPTIONS.md, option 2): a dismissal hides the
  // pair both ways, so the sender cannot infer it from the person reappearing.
  ["Sam dismissed my interest", () => interest("me", "sam", "dismissed"), false, false, false],
  // Today's behaviour, kept on purpose: expiry is a product question, not part of this change.
  ["Sam's interest to me expired", () => interest("sam", "me", "expired"), true, false, false],
  ["my interest to Sam expired", () => interest("me", "sam", "expired"), true, false, false],
  ["no relationship at all", async () => {}, true, false, false],
];

for (const [name, setup, inDiscover, inInbox, inChat] of STATES) {
  test(`${name}: Discover ${inDiscover ? "yes" : "no"}, Inbox ${inInbox ? "yes" : "no"}, Chat ${inChat ? "yes" : "no"}`, async () => {
    await reset();
    await setup();
    const discover = await discoverRows(sql, "me");
    const inbox = await inboxRows(sql, "me");
    const chat = await query(CHAT_SQL, ["me"]);
    assert.equal(discover.some((r) => r.user_id === "sam"), inDiscover, "Discover");
    assert.equal(inbox.some((r) => r.sender_id === "sam"), inInbox, "Inbox");
    assert.equal(chat.length > 0, inChat, "Chat");
    // The control is never hidden by anything about Sam.
    assert.ok(discover.some((r) => r.user_id === "kim"), "a person with no relationship stays in Discover");
  });
}

// The Inbox uses the same photo rule as Discover (the photos list). The old `photo` column is
// never empty ('mark' by default), so it let senders with no photo through.
test("a pending sender with no photo is not in the Inbox", async () => {
  await reset();
  await interest("sam", "me", "pending");
  await query(`update profiles set photos = '[]'::jsonb, photo = 'mark' where user_id = 'sam'`);
  try {
    assert.equal((await inboxRows(sql, "me")).length, 0, "no photo, not in the Inbox");
  } finally {
    await query(`update profiles set photos = '["x"]'::jsonb, photo = 'has' where user_id = 'sam'`);
  }
  assert.equal((await inboxRows(sql, "me")).length, 1, "with a photo, back in the Inbox");
});

test("a matched person is in exactly one of Inbox and Chat, never in both, and never in Discover", async () => {
  await reset();
  await interest("sam", "me", "pending");
  assert.equal((await inboxRows(sql, "me")).length, 1, "starts in the Inbox");
  // What reciprocate does: both interests become matched and the match row is inserted.
  await query(`update interests set status = 'matched'`);
  await match("sam", "me");
  assert.equal((await inboxRows(sql, "me")).length, 0, "leaves the Inbox");
  assert.equal((await query(CHAT_SQL, ["me"])).length, 1, "appears in Chat");
  assert.ok(!(await discoverRows(sql, "me")).some((r) => r.user_id === "sam"), "and is not in Discover");
});
