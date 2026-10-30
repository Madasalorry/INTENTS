// Expiry refunds, analytics events, OODA metrics and unmatch. These replace the
// retired verify-expiry / verify-events / verify-ooda / verify-unmatch scripts
// (archive/retired-scripts/). Each test runs on a fresh in-memory PGLite with
// every migrations/*.sql applied in order, the same set the app's PGLite
// fallback applies, so no TEST_DATABASE_URL is needed.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { allocateInterest, expireDue } from "../src/lib/intents-allocate.ts";
import { runExpiryJob } from "../src/lib/intents-cron.ts";
import { oodaFromEvents } from "../src/lib/intents-ooda.ts";
import { loadPhoto, ownsPhotos, pruneRemovedPhotos, storePhoto } from "../src/lib/intents-photos.ts";
import { unmatchPair } from "../src/lib/intents-unmatch.ts";
import { badgeWord, setCopyMode, visibleCasualStyle } from "../src/lib/intents-mode.ts";

const MIGRATIONS = join(dirname(fileURLToPath(import.meta.url)), "..", "migrations");
const DAY = "2026-10-18";
const at = (time) => new Date(`${time}Z`);

async function freshDb(users) {
  const db = new PGlite();
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(MIGRATIONS, file), "utf8"));
  }
  for (const [id, balance, dailySpend = 0] of users) {
    await db.query(
      `insert into profiles (user_id, display_name, age, city, intent) values ($1, $1, 30, 'London', 'dating')`,
      [id],
    );
    await db.query(
      `insert into token_accounts (user_id, balance, daily_spend, day_key) values ($1, $2, $3, $4)`,
      [id, balance, dailySpend, DAY],
    );
  }
  const query = async (text, params = []) => (await db.query(text, params)).rows;
  const sql = {
    query,
    transaction: (fn) =>
      db.transaction((tx) => fn({ query: async (text, params = []) => (await tx.query(text, params)).rows })),
  };
  const account = async (id) => {
    const row = (await query(`select balance, daily_spend from token_accounts where user_id = $1`, [id]))[0];
    return { balance: Number(row.balance), daily_spend: Number(row.daily_spend) };
  };
  return { db, query, sql, account };
}

test("expiry: 7 days refunds the original cost once; daily_spend unchanged", async () => {
  const { query, sql, account } = await freshDb([["a", 10], ["b", 10]]);
  const sent = await allocateInterest(sql, "a", "b", "strong", at(`${DAY}T12:00:00`));
  assert.equal(sent.ok, true);
  assert.equal(sent.cost, 5);
  assert.equal(new Date(sent.expires_at).getTime() - at(`${DAY}T12:00:00`).getTime(), 7 * 24 * 3600 * 1000);
  assert.deepEqual(await account("a"), { balance: 5, daily_spend: 5 });

  assert.deepEqual(await expireDue(query, at("2026-10-25T11:59:59")), [], "not before 7 days");

  const expired = await expireDue(query, at("2026-10-25T12:00:01"));
  assert.equal(expired.length, 1);
  assert.equal(expired[0].refunded, 5);
  assert.deepEqual(await account("a"), { balance: 10, daily_spend: 5 }, "refund does not lower daily_spend");

  assert.deepEqual(await expireDue(query, at("2026-10-26T00:00:00")), [], "refund happens once");
  assert.deepEqual(await account("a"), { balance: 10, daily_spend: 5 });
  const status = (await query(`select status from interests where id = $1`, [sent.interest_id]))[0].status;
  assert.equal(status, "expired");

  const again = await allocateInterest(sql, "a", "b", "standard", at("2026-10-25T12:00:02"));
  assert.equal(again.ok, true, "the pair is free again after expiry");
});

test("events: send and expiry are logged; the recipient's event carries no cost or balance", async () => {
  const { query, sql } = await freshDb([["a", 10], ["b", 10]]);
  const sent = await allocateInterest(sql, "a", "b", "standard", at(`${DAY}T12:00:00`));
  assert.equal(sent.code, 201);
  const again = await allocateInterest(sql, "a", "b", "high", at(`${DAY}T12:01:00`));
  assert.equal(again.error, "active_interest_exists");
  await expireDue(query, at("2026-10-26T00:00:00"));

  const names = (await query(`select name from events`)).map((row) => row.name);
  for (const name of ["tokens_spent", "interest_sent", "interest_received", "interest_expired", "tokens_refunded"]) {
    assert.ok(names.includes(name), `${name} logged`);
  }
  const received = (await query(`select props from events where name = 'interest_received'`))[0].props;
  const leaked = Object.keys(received).filter((key) => /cost|balance|spend/i.test(key));
  assert.deepEqual(leaked, [], "interest_received must not expose cost or balance");
});

test("OODA: level mix, reciprocation, dismiss and open rates, tokens per sender", async () => {
  const { query, sql } = await freshDb([["a", 10], ["b", 10], ["c", 10]]);
  const standard = await allocateInterest(sql, "a", "b", "standard", at(`${DAY}T12:00:00`));
  const strong = await allocateInterest(sql, "a", "c", "strong", at(`${DAY}T12:01:00`));
  await query(
    `insert into events (id, name, user_id, props) values
       ('evt-back', 'interest_reciprocated', 'c', $1::jsonb),
       ('evt-open', 'interest_opened', 'c', $2::jsonb),
       ('evt-dismiss', 'interest_dismissed', 'b', $3::jsonb)`,
    [
      JSON.stringify({ original_interest_id: strong.interest_id, reciprocal_level: "standard", recipient_id: "c" }),
      JSON.stringify({ interest_id: strong.interest_id, level: "strong" }),
      JSON.stringify({ interest_id: standard.interest_id, level: "standard" }),
    ],
  );

  const report = oodaFromEvents(await query(`select name, props from events order by created_at`));
  const observe = report.observe;
  assert.equal(observe.level_distribution.standard, 1);
  assert.equal(observe.level_distribution.strong, 1);
  assert.equal(observe.reciprocation_rate_by_level.strong, 1);
  assert.equal(observe.reciprocation_rate_by_level.standard, 0);
  assert.equal(observe.dismiss_rate_by_level.standard, 1);
  assert.equal(observe.open_rate_by_level.strong, 1);
  assert.equal(observe.avg_tokens_per_sender, 6);
  assert.equal(report.orient.levels_differentiated, true);
  assert.equal(report.orient.only_standard, false);
});

test("unmatch: closes match and interests, no refund, no notice, no re-match", async () => {
  const { db, query, sql, account } = await freshDb([["a", 5, 5], ["b", 9, 1], ["c", 10]]);
  await db.exec(`
    insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at) values
      ('int-ab', 'a', 'b', 'strong', 5, 'matched', now() - interval '8 days'),
      ('int-ba', 'b', 'a', 'standard', 1, 'matched', now() - interval '8 days');
    insert into matches (id, user_a_id, user_b_id, level_a, level_b) values
      ('match-ab', 'a', 'b', 'strong', 'standard');
  `);

  assert.deepEqual(await unmatchPair(query, "c", "match-ab"), { ok: false, error: "not_in_active_match" });
  const closed = await unmatchPair(query, "a", "match-ab");
  assert.deepEqual(closed, { ok: true, match_id: "match-ab", refunded: false, notified: false });
  assert.equal((await unmatchPair(query, "b", "match-ab")).ok, false, "already closed");

  assert.equal((await query(`select active from matches where id = 'match-ab'`))[0].active, false);
  const statuses = (await query(`select status from interests order by id`)).map((row) => row.status);
  assert.deepEqual(statuses, ["unmatched", "unmatched"]);

  assert.deepEqual(await expireDue(query, new Date()), [], "an unmatched interest is never refunded on expiry");
  const again = await allocateInterest(sql, "a", "b", "standard", at(`${DAY}T12:00:00`));
  assert.equal(again.error, "unmatched_pair");
  assert.deepEqual(await account("a"), { balance: 5, daily_spend: 5 });
  assert.deepEqual(await account("b"), { balance: 9, daily_spend: 1 });
});

test("scheduled expiry: needs CRON_SECRET, refunds once even when runs overlap", async () => {
  const { query, sql, account } = await freshDb([["a", 10], ["b", 10], ["c", 10]]);
  await allocateInterest(sql, "a", "b", "strong", at(`${DAY}T12:00:00`));
  await allocateInterest(sql, "a", "c", "standard", at(`${DAY}T12:01:00`));
  const later = at("2026-10-26T00:00:00");

  assert.deepEqual(await runExpiryJob(query, "Bearer anything", undefined, later), {
    ok: false, status: 503, error: "cron_secret_unset",
  });
  assert.deepEqual(await runExpiryJob(query, null, "s3cret", later), { ok: false, status: 401, error: "unauthorized" });
  assert.deepEqual(await runExpiryJob(query, "Bearer wrong", "s3cret", later), {
    ok: false, status: 401, error: "unauthorized",
  });
  assert.deepEqual(await account("a"), { balance: 4, daily_spend: 6 }, "refused runs change nothing");

  const runs = await Promise.all([
    runExpiryJob(query, "Bearer s3cret", "s3cret", later),
    runExpiryJob(query, "Bearer s3cret", "s3cret", later),
  ]);
  assert.equal(runs.reduce((n, r) => n + r.expired, 0), 2, "each interest expires once across both runs");
  assert.equal(runs.reduce((n, r) => n + r.refunded_tokens, 0), 6);
  assert.deepEqual(await account("a"), { balance: 10, daily_spend: 6 });
  assert.deepEqual(await runExpiryJob(query, "Bearer s3cret", "s3cret", later), {
    ok: true, status: 200, expired: 0, refunded_tokens: 0,
  });
});

test("photos in the database: store, serve, ownership, size limit, prune", async () => {
  const { query } = await freshDb([["a", 10], ["b", 10]]);
  const bytes = Buffer.from(Array.from({ length: 300 }, (_, i) => i % 256));
  const dataUrl = (mime, buf = bytes) => `data:${mime};base64,${buf.toString("base64")}`;

  const jpg = await storePhoto(query, "a", dataUrl("image/jpeg"));
  const png = await storePhoto(query, "a", dataUrl("image/png"));
  assert.match(jpg, /^\/photos\/[0-9a-f-]{36}\.jpg$/);
  const file = jpg.slice("/photos/".length);
  const served = await loadPhoto(query, file);
  assert.equal(served.mime, "image/jpeg");
  assert.ok(served.bytes.equals(bytes), "same bytes back");
  assert.equal(await loadPhoto(query, file.replace(".jpg", ".png")), null, "extension must match type");
  assert.equal(await loadPhoto(query, `${crypto.randomUUID()}.jpg`), null, "unknown id");
  assert.equal(await loadPhoto(query, "../etc/passwd"), null);

  await assert.rejects(storePhoto(query, "a", "data:image/svg+xml;base64,PHN2Zz4="), /photo/, "svg refused");
  await assert.rejects(storePhoto(query, "a", "data:image/jpeg;base64,not base64!"), /photo/);
  await assert.rejects(storePhoto(query, "a", dataUrl("image/jpeg", Buffer.alloc(135001, 1))), { code: "23514" });
  await assert.rejects(storePhoto(query, "nobody", dataUrl("image/jpeg")), { code: "23503" }, "needs a profile");

  assert.equal(await ownsPhotos(query, "a", [jpg, png, "/uploads/sample.svg"]), true);
  assert.equal(await ownsPhotos(query, "b", [jpg]), false, "cannot reuse someone else's photo");

  await pruneRemovedPhotos(query, "a", [png]);
  assert.equal(await loadPhoto(query, file), null, "removed photo deleted");
  assert.ok(await loadPhoto(query, png.slice("/photos/".length)), "kept photo stays");
  await pruneRemovedPhotos(query, "a", []);
  assert.deepEqual(await query(`select id from photo_files`), []);
});

test("casual mode: only for Short-term or FWB, resets when intent changes, viewer's own badge words", async () => {
  const { query } = await freshDb([["a", 10], ["b", 10]]);
  const mode = async (id) => (await query(`select copy_mode, casual_style from profiles where user_id = $1`, [id]))[0];

  // Database refuses casual for any other intent, or without a style.
  await assert.rejects(query(`update profiles set copy_mode = 'casual', casual_style = 'fwb' where user_id = 'a'`), { code: "23514" });
  await query(`update profiles set intent = 'nsa' where user_id = 'a'`);
  await assert.rejects(query(`update profiles set copy_mode = 'casual' where user_id = 'a'`), { code: "23514" });

  // setCopyMode rules.
  assert.deepEqual(await setCopyMode(query, "b", "casual", "fwb"), { ok: false, code: 409, error: "casual_needs_short_term" });
  assert.deepEqual(await setCopyMode(query, "nobody", "casual", "fwb"), { ok: false, code: 404, error: "incomplete" });
  assert.equal((await setCopyMode(query, "a", "casual", "spicy")).error, "unknown_style");
  assert.equal((await setCopyMode(query, "a", "loud", null)).error, "unknown_mode");
  assert.deepEqual(await setCopyMode(query, "a", "casual", "fwb"), { ok: true, copy_mode: "casual", casual_style: "fwb" });
  assert.deepEqual(await mode("a"), { copy_mode: "casual", casual_style: "fwb" });
  for (const style of ["fun", "consistent", "exploring", "chat_first", "dtf", "fwb"]) {
    assert.equal((await setCopyMode(query, "a", "casual", style)).ok, true, `${style} allowed (0016)`);
  }
  await assert.rejects(query(`update profiles set casual_style = 'spicy' where user_id = 'a'`), { code: "23514" });
  assert.equal(visibleCasualStyle("casual", "casual", "chat_first"), "Chat first");
  assert.deepEqual(await mode("b"), { copy_mode: "standard", casual_style: null }, "refused switch changed nothing");

  // Changing intent away from nsa resets to standard (same SQL as savePreferences).
  const setIntent = (id, intent) => query(
    `update profiles set intent = $2,
       copy_mode = case when $2::text = 'nsa' then copy_mode else 'standard' end,
       casual_style = case when $2::text = 'nsa' then casual_style else null end
     where user_id = $1`, [id, intent]);
  await setIntent("a", "nsa");
  assert.deepEqual(await mode("a"), { copy_mode: "casual", casual_style: "fwb" }, "staying nsa keeps casual");
  await setIntent("a", "dating");
  assert.deepEqual(await mode("a"), { copy_mode: "standard", casual_style: null }, "leaving nsa resets");
  await assert.rejects(query(`update profiles set intent = 'dating', copy_mode = 'casual', casual_style = 'fun' where user_id = 'b'`), { code: "23514" });

  // Badge words follow the viewer; still words, never numbers.
  assert.equal(badgeWord("high", "standard"), "Highly interested");
  assert.equal(badgeWord("high", "casual"), "Keen");
  for (const level of ["standard", "high", "strong"]) for (const m of ["standard", "casual"]) assert.doesNotMatch(badgeWord(level, m), /\d/);

  // Casual style shows only between two casual users.
  assert.equal(visibleCasualStyle("casual", "casual", "fwb"), "Friends with benefits");
  assert.equal(visibleCasualStyle("standard", "casual", "fwb"), null);
  assert.equal(visibleCasualStyle("casual", "standard", null), null);
});
