// Retention (docs/demo/RETENTION.md, the Balanced package): account deletion, the daily purge and the
// end-of-beta operations. The history is made by the real code (sends, replies, expiry), then
// erased. Ids are long and distinctive so any leftover is found by a plain search.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import pg from "pg";
import { PGlite } from "@electric-sql/pglite";
import { COPY } from "../src/lib/copy.ts";
import { aliasEventRow, aliasLabel, aliasMap, aliasText } from "../src/lib/intents-alias.ts";
import { NOTICE_VERSION, acceptNotice, noticeAccepted } from "../src/lib/intents-notice.ts";
import { allocateInterest } from "../src/lib/intents-allocate.ts";
import { record, recordOnce } from "../src/lib/intents-events.ts";
import { integrityProblems } from "../src/lib/intents-integrity.ts";
import { buildDashboard, defaultFilters, metricsCsv } from "../src/lib/intents-metrics.ts";
import { reciprocateInterest } from "../src/lib/intents-reciprocate.ts";
import {
  MESSAGE_DAYS_AFTER_MATCH_ENDS,
  REPORT_TEXT_DAYS,
  anonymiseAllEvents,
  deleteAccount,
  deleteAllTesterAccounts,
  eraseInEvents,
  runRetentionPurge,
} from "../src/lib/intents-retention.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const NOW = new Date();
const SENT = new Date(NOW.getTime() - 60_000);
const DAY = SENT.toISOString().slice(0, 10);
const ago = (d) => new Date(NOW.getTime() - d * 86_400_000).toISOString();

const A = "usr-leaver-4f9a2c7e1b3d"; // the person who asks to be deleted
const B = "usr-partner-8d2e6a0c5f17"; // matched with A
const C = "usr-sender-13b7e9d4a2c6"; // sent A an interest that is still open
const D = "usr-other-77ac01e5b9d3"; // A reported D, D reported A, D blocked A
const EMAIL_A = "leaver@example.com";
const sid = (id) => `sess-${id.slice(4, 10)}`; // opaque, like a real session id: it does not contain the user id

async function freshDb() {
  const db = new PGlite();
  for (const file of readdirSync(join(ROOT, "migrations")).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(ROOT, "migrations", file), "utf8"));
  }
  const query = async (text, params = []) => (await db.query(text, params)).rows;
  const sql = {
    query,
    transaction: (fn) => db.transaction((tx) => fn({ query: async (text, params = []) => (await tx.query(text, params)).rows })),
  };
  const person = async (id, { sample = false, email } = {}) => {
    await query(`insert into profiles (user_id, display_name, age, city, intent, is_sample) values ($1, $2, 30, 'London', 'dating', $3) on conflict (user_id) do nothing`, [id, `Name ${id.slice(4, 10)}`, sample]);
    await query(`insert into token_accounts (user_id, balance, daily_spend, day_key) values ($1, 10, 0, $2) on conflict (user_id) do update set balance = 10, daily_spend = 0, day_key = $2`, [id, DAY]);
    if (email) {
      await query(`insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1, $2, $3, true, now(), now())`, [id, `Name ${id.slice(4, 10)}`, email]);
      await query(`insert into "session" (id, "expiresAt", token, "updatedAt", "ipAddress", "userAgent", "userId") values ($1, now() + interval '5 days', $2, now(), '203.0.113.7', 'TestBrowser/1.0', $3)`, [`sess-${id}`, `tok-${id}`, id]);
      await query(`insert into "account" (id, "accountId", "providerId", "userId", password, "updatedAt") values ($1, $2, 'credential', $3, 'hash', now())`, [`acct-${id}`, id, id]);
      await query(`insert into verification (id, identifier, value, "expiresAt") values ($1, $2, 'tokenvalue', now() + interval '1 day')`, [`ver-${id}`, email]);
    }
  };
  return { db, query, sql, person };
}

/** Where a person's id can still be found, table by table. Empty means nothing of them is left. */
async function whereIs(query, id) {
  const probes = {
    profiles: `select 1 from profiles where user_id = $1`,
    token_accounts: `select 1 from token_accounts where user_id = $1`,
    interests: `select 1 from interests where sender_id = $1 or recipient_id = $1`,
    matches: `select 1 from matches where user_a_id = $1 or user_b_id = $1`,
    messages: `select 1 from messages where sender_id = $1`,
    message_flags: `select 1 from message_flags where reporter_id = $1 or sender_id = $1`,
    reports: `select 1 from reports where reporter_id = $1 or reported_id = $1 or position($1 in coalesce(context, '')) > 0`,
    passes: `select 1 from passes where user_id = $1 or passed_id = $1`,
    blocks: `select 1 from blocks where blocker_id = $1 or blocked_id = $1`,
    photo_files: `select 1 from photo_files where owner_id = $1`,
    seen_notices: `select 1 from seen_notices where user_id = $1`,
    consents: `select 1 from consents where user_id = $1`,
    user: `select 1 from "user" where id = $1`,
    session: `select 1 from "session" where "userId" = $1`,
    account: `select 1 from "account" where "userId" = $1`,
    verification: `select 1 from verification where position($1 in identifier) > 0`,
    events: `select 1 from events where user_id = $1 or subject_id = $1 or position($1 in props::text) > 0 or position($1 in coalesce(dedupe_key, '')) > 0 or position($1 in coalesce(session_id, '')) > 0`,
  };
  const found = [];
  for (const [table, text] of Object.entries(probes)) if ((await query(text, [id])).length > 0) found.push(table);
  return found;
}

/** A history made by the real code, with a trace of A in every table. */
async function history() {
  const t = await freshDb();
  const { query, sql } = t;
  await t.person(A, { email: EMAIL_A });
  for (const id of [B, C, D]) await t.person(id, { email: `${id.slice(4, 10)}@example.com` });
  await t.person("sample-sam", { sample: true }).catch(() => undefined);
  await query(`insert into photo_files (id, owner_id, mime, bytes) values ('photo-a', $1, 'image/png', '\\x89504e47'::bytea)`, [A]);
  await query(`insert into consents (user_id, version) values ($1, 'v1')`, [A]);

  const list = (viewer, ids) => ({ user_id: viewer, session_id: sid(viewer), count: ids.length, viewer_intent: "dating", items: ids.map((id, i) => ({ id, position: i + 1, intent_relation: "same", compat_band: "high", candidate_age_band: "25-29", distance_band: "<5", profile_version: "2026-10-01T00:00:00Z" })) });
  await record(query, "sign_in", { user_id: A, method: "sign_in" });
  await recordOnce(query, "session_start", `session_start:${sid(A)}`, { user_id: A, session_id: sid(A) });
  await record(query, "onboarding_completed", { user_id: A, session_id: sid(A) });
  await recordOnce(query, "profiles_displayed", `profiles_displayed:${sid(A)}:${A}:k1`, list(A, [B, D]));
  await recordOnce(query, "profile_viewed", `profile_viewed:${sid(A)}:${A}:${B}`, { user_id: A, session_id: sid(A), profile_id: B, position: 1, list: "discover" });
  await record(query, "profiles_displayed", list(D, [A, B])); // someone else's list that contains A
  await query(`insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at) values ($1, 'sample-sam', $2, 'strong', 5, 'pending', '2027-01-01')`, [`seed-${A}`, A]);
  await recordOnce(query, "interest_opened", `interest_opened:seed-${A}`, { recipient_id: A, sender_id: "sample-sam", interest_id: `seed-${A}`, level: "strong" });

  const ab = await allocateInterest(sql, A, B, "strong", SENT, { sessionId: sid(A), position: 1, list: "discover" });
  const ad = await allocateInterest(sql, A, D, "standard", SENT, { sessionId: sid(A) });
  const ca = await allocateInterest(sql, C, A, "standard", SENT, { sessionId: sid(C) });
  for (const r of [ab, ad, ca]) assert.equal(r.ok, true);
  const reply = await reciprocateInterest(sql, B, ab.interest_id, "high", SENT, { sessionId: sid(B) });
  assert.equal(reply.ok, true);

  const say = async (sender, body) => {
    const id = `msg-${crypto.randomUUID()}`;
    await query(`insert into messages (id, match_id, sender_id, body) values ($1, $2, $3, $4)`, [id, reply.match_id, sender, body]);
    await record(query, "message_sent", { match_id: reply.match_id, sender_id: sender, message_length: body.length, is_first_message: false });
    return id;
  };
  const aMsg = await say(A, "hello from the leaver");
  const bMsg = await say(B, "hello from the partner");
  // B flags A's message; A flags B's message (each flag copies the text it is about).
  await query(`insert into message_flags (id, match_id, message_id, reporter_id, sender_id, body) values ('flag-1', $1, $2, $3, $4, 'hello from the leaver'), ('flag-2', $1, $5, $4, $3, 'hello from the partner')`, [reply.match_id, aMsg, B, A, bMsg]);
  // A reports D (A's note); D reports A (D's note, with a copy of A's words).
  const ctx = (note, sender, body) => JSON.stringify({ note, level: "standard", messages: [{ sender_id: sender, body }] });
  await query(`insert into reports (id, reporter_id, reported_id, reason, context) values ('rep-1', $1, $2, 'Spam', $3), ('rep-2', $2, $1, 'Harassment', $4)`, [A, D, ctx("note written by the leaver", D, "words of D"), ctx("note written by D", A, "words of the leaver")]);
  await query(`insert into passes (user_id, passed_id) values ($1, $2)`, [A, C]);
  await query(`insert into blocks (blocker_id, blocked_id) values ($1, $2)`, [D, A]);
  await query(`insert into seen_notices (user_id, event_id) select $1, id from events where name = 'sign_in' limit 1`, [A]);

  const events = async () => query(`select id, name, user_id, subject_id, seq, session_id, account_type, created_at, props from events order by seq`);
  const profiles = async () => query(`select user_id as id, display_name as name, updated_at from profiles`);
  const dash = async () => {
    const people = (await query(`select user_id as id, display_name as name from profiles where is_sample = false order by created_at, user_id`));
    return buildDashboard({ events: await events(), seeds: [], testers: people, profiles: await profiles(), integrity: null, filters: { ...defaultFilters(NOW), includeTestData: true }, now: NOW });
  };
  return { ...t, ids: { ab, ad, ca, reply, aMsg, bMsg }, events, dash };
}

// -------------------------------------------------------------------- deletion

test("deleting an account removes every trace of the person and keeps the other person's side", async () => {
  const { db, query, sql, ids, events, dash } = await history();
  assert.ok((await whereIs(query, A)).length >= 15, "the history really does mention A everywhere");
  const before = await dash();
  const eventsBefore = (await events()).length;
  const distinctPeopleBefore = (await query(`select count(distinct user_id)::int as n from events`))[0].n;
  const cBalance = Number((await query(`select balance from token_accounts where user_id = $1`, [C]))[0].balance);

  const result = await deleteAccount(sql, A, NOW);
  assert.equal(result.ok, true);
  assert.match(result.token, /^erased-[0-9a-f-]{36}$/);

  // Nothing of A is left anywhere, including inside the event log (columns, lists, "once" keys, the seeded interest's id).
  assert.deepEqual(await whereIs(query, A), []);
  assert.ok(!JSON.stringify(await events()).includes(A));
  assert.ok(!JSON.stringify(await query(`select * from reports`)).includes(A));

  // The other person's words and records stay for now.
  const left = await query(`select sender_id, body from messages`);
  assert.deepEqual(left.map((m) => [m.sender_id, m.body]), [[B, "hello from the partner"]]);
  const match = (await query(`select user_a_id, user_b_id, active, ended_at from matches`))[0];
  assert.deepEqual([match.user_a_id === result.token || match.user_b_id === result.token, match.active, match.ended_at !== null], [true, false, true]);
  assert.equal((await query(`select count(*)::int as n from photo_files where owner_id = $1`, [A]))[0].n, 0);

  // Flags: the one about A's message goes; the one A made stays, under the token, with the other person's text.
  const flags = await query(`select id, reporter_id, body from message_flags`);
  assert.deepEqual(flags.map((f) => [f.id, f.reporter_id === result.token, f.body]), [["flag-2", true, "hello from the partner"]]);

  // Reports: both kept under the token; what A wrote is gone, what the other person wrote is not.
  const rep1 = (await query(`select reporter_id, context from reports where id = 'rep-1'`))[0];
  assert.equal(rep1.reporter_id, result.token);
  assert.deepEqual([JSON.parse(rep1.context).note, JSON.parse(rep1.context).messages[0].body], ["", "words of D"]);
  const rep2 = (await query(`select reported_id, context from reports where id = 'rep-2'`))[0];
  assert.equal(rep2.reported_id, result.token);
  assert.deepEqual([JSON.parse(rep2.context).note, JSON.parse(rep2.context).messages], ["note written by D", []]);

  // The consent record stays, without the person.
  assert.deepEqual((await query(`select user_id from consents`)).map((r) => r.user_id), [result.token]);

  // A person who sent A an interest that was still open is refunded, the usual way, and told nothing else.
  assert.equal(Number((await query(`select balance from token_accounts where user_id = $1`, [C]))[0].balance), cBalance + 1);
  // Two open interests were addressed to A: C's, and the seeded one from sample-sam (refunded to sample-sam, tagged test data).
  assert.equal(result.counts.interests_refunded, 2);
  const refunds = await query(`select props from events where name = 'tokens_refunded' and props->>'reason' = 'recipient_erased'`);
  assert.deepEqual(refunds.map((r) => [r.props.amount_refunded, r.props.synthetic === true]).sort(), [[1, false], [5, true]]);

  // The event log: nothing added except the two expiries, two refunds and the erasure record, nothing lost, one pseudonym per person.
  const after = await events();
  assert.equal(after.length, eventsBefore + 5, "two expiries, two refunds and the erasure record");
  assert.equal((await query(`select count(distinct user_id)::int as n from events where user_id is not null`))[0].n, distinctPeopleBefore);
  assert.equal(after.filter((e) => e.user_id === result.token).length > 5, true);
  const erased = after.find((e) => e.name === "account_erased");
  assert.equal(erased.props.erased_token, result.token);

  // The dashboard counts the same people and the same activity.
  const afterDash = await dash();
  const get = (d, section, id) => d.sections.find((s) => s.id === section).metrics.find((m) => m.id === id).value;
  assert.equal(get(afterDash, "0", "testers"), get(before, "0", "testers"), "the tester count is unchanged");
  assert.equal(get(afterDash, "5", "interests"), get(before, "5", "interests"));
  assert.equal(get(afterDash, "7", "matches"), get(before, "7", "matches"));
  const funnel = (d) => d.sections.find((s) => s.id === "1").tables.find((x) => x.id === "funnel").rows.map((r) => r.cells[0].value);
  assert.deepEqual(funnel(afterDash), funnel(before));

  // And the records still agree with each other.
  assert.deepEqual(await integrityProblems(query), []);
  assert.deepEqual(ids.reply.ok, true);
  await db.close();
});

test("deleting twice, or deleting nobody, is refused and changes nothing", async () => {
  const { db, query, sql } = await history();
  assert.deepEqual(await deleteAccount(sql, "usr-nobody-0000000000", NOW), { ok: false, error: "not_found" });
  assert.equal((await deleteAccount(sql, A, NOW)).ok, true);
  assert.deepEqual(await deleteAccount(sql, A, NOW), { ok: false, error: "not_found" });
  assert.equal((await query(`select count(*)::int as n from events where name = 'account_erased'`))[0].n, 1);
  await db.close();
});

test("a failure part-way through deleting leaves everything exactly as it was, and a retry works once", async () => {
  const { db, query, sql, events } = await history();
  const snapshot = async () => ({
    events: JSON.stringify(await events()),
    tables: await Promise.all(["profiles", "interests", "messages", "matches", "reports", "message_flags", "consents", "passes", "blocks"].map(async (t) => (await query(`select count(*)::int as n from ${t}`))[0].n)),
    cBalance: (await query(`select balance from token_accounts where user_id = $1`, [C]))[0].balance,
    user: (await query(`select count(*)::int as n from "user" where id = $1`, [A]))[0].n,
  });
  const before = await snapshot();
  for (const [table, when, label] of [
    ["photo_files", "delete", "fail_photos"], // after messages, flags, interests and matches have been changed
    ["events", "insert", "fail_last_event"], // at the very end, after every other step
  ]) {
    await db.exec(`
      create or replace function inject_failure() returns trigger language plpgsql as $$ begin raise exception 'injected failure'; end $$;
      create trigger ${label} before ${when} on ${table} for each row when (${table === "events" ? "new.name = 'account_erased'" : "true"}) execute function inject_failure();`);
    await assert.rejects(() => deleteAccount(sql, A, NOW), /injected failure/);
    assert.deepEqual(await snapshot(), before, `${label}: nothing changed`);
    assert.deepEqual((await whereIs(query, A)).includes("profiles"), true);
    await db.exec(`drop trigger ${label} on ${table}`);
  }
  assert.equal((await deleteAccount(sql, A, NOW)).ok, true);
  assert.deepEqual(await whereIs(query, A), []);
  await db.close();
});

test("replacing an id in the event log is exact: other ids, other words and special characters are left alone", async () => {
  const { db, query, sql } = await freshDb();
  const id = "ab.c+d";
  const other = "ab.c+d-and-more"; // contains the id, but is a different value
  await record(query, "e1", { user_id: id, profile_id: other, note: "ab.c+d inside a sentence", list: [id, other], nested: { id } });
  await record(query, "e2", { user_id: other });
  await recordOnce(query, "e3", `e3:s1:${id}:${other}:k`, { user_id: id });
  assert.equal((await query(`select props->>'dedupe_key' as k from events where name = 'e3'`))[0].k, `e3:s1:${id}:${other}:k`, "the key is also copied into props");
  await recordOnce(query, "e4", `e4:seed-${id}`, { user_id: "someone" });
  await record(query, "e5", { interest_id: `seed-${id}`, user_id: "someone" });
  const changed = await sql.transaction((tx) => eraseInEvents(tx, id, "erased-token-1"));
  assert.equal(changed, 4);
  const rows = Object.fromEntries((await query(`select name, user_id, props, dedupe_key from events`)).map((r) => [r.name, r]));
  assert.equal(rows.e1.user_id, "erased-token-1");
  assert.deepEqual([rows.e1.props.profile_id, rows.e1.props.note, rows.e1.props.list, rows.e1.props.nested], [other, "ab.c+d inside a sentence", ["erased-token-1", other], { id: "erased-token-1" }]);
  assert.equal(rows.e2.user_id, other, "a longer id that merely contains it is not touched");
  assert.equal(rows.e3.dedupe_key, `e3:s1:erased-token-1:${other}:k`);
  assert.equal(rows.e3.props.dedupe_key, `e3:s1:erased-token-1:${other}:k`, "and so is the copy in props");
  assert.equal(rows.e4.dedupe_key, "e4:seed-erased-token-1");
  assert.equal(rows.e5.props.interest_id, "seed-erased-token-1");
  await db.close();
});

// ------------------------------------------------------------------ the purge

test("the daily purge deletes on the 30 and 90 day rules, respects holds, and is safe to repeat", async () => {
  const { db, query, sql, person } = await freshDb();
  for (const id of ["usr-p1-aaaaaaaaaaaa", "usr-p2-bbbbbbbbbbbb", "usr-p3-cccccccccccc", "usr-p4-dddddddddddd", "usr-p5-eeeeeeeeeeee", "usr-p6-ffffffffffff"]) await person(id);
  const m = async (id, a, b, active, endedDaysAgo) =>
    query(`insert into matches (id, user_a_id, user_b_id, level_a, level_b, active, ended_at) values ($1, $2, $3, 'standard', 'standard', $4, $5)`, [id, a, b, active, endedDaysAgo === null ? null : ago(endedDaysAgo)]);
  const msg = (id, match) => query(`insert into messages (id, match_id, sender_id, body) values ($1, $2, 'usr-p1-aaaaaaaaaaaa', 'text')`, [id, match]);
  await m("m-live", "usr-p1-aaaaaaaaaaaa", "usr-p2-bbbbbbbbbbbb", true, null);
  await m("m-29", "usr-p1-aaaaaaaaaaaa", "usr-p3-cccccccccccc", false, 29);
  await m("m-31", "usr-p1-aaaaaaaaaaaa", "usr-p4-dddddddddddd", false, 31);
  await m("m-31-flagged", "usr-p1-aaaaaaaaaaaa", "usr-p5-eeeeeeeeeeee", false, 31);
  await m("m-erased", "usr-p1-aaaaaaaaaaaa", "erased-0000", false, 40);
  await m("m-erased-recent", "usr-p1-aaaaaaaaaaaa", "erased-1111", false, 5);
  for (const [id, match] of [["x-live", "m-live"], ["x-29", "m-29"], ["x-31", "m-31"], ["x-31f", "m-31-flagged"], ["x-erased", "m-erased"]]) await msg(id, match);
  // Flags: one 89 days old, one 91, one 120 days old on hold; reports: 89, 91, and 120 on hold.
  await query(`insert into message_flags (id, match_id, message_id, reporter_id, sender_id, body, created_at, hold) values
    ('f-89', 'm-31-flagged', 'x-31f', 'r', 's', 'copied', $1, false), ('f-91', 'm-erased', 'x-erased', 'r', 's', 'copied', $2, false)`, [ago(89), ago(91)]);
  const ctx = JSON.stringify({ note: "private note", level: "high", messages: [{ sender_id: "s", body: "private copy" }] });
  await query(`insert into reports (id, reporter_id, reported_id, reason, context, created_at, hold) values
    ('r-89', 'a', 'b', 'Spam', $1, $2, false), ('r-91', 'a', 'b', 'Spam', $1, $3, false), ('r-hold', 'a', 'b', 'Spam', $1, $4, true), ('r-old', 'a', 'b', 'Spam', $1, $3, false)`, [ctx, ago(89), ago(91), ago(120)]);
  await query(`delete from reports where id = 'r-old'`);
  // Logins: one session and one login token expired, one of each still valid.
  await query(`insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ('usr-p1-aaaaaaaaaaaa', 'x', 'p1@example.com', true, now(), now())`);
  await query(`insert into "session" (id, "expiresAt", token, "updatedAt", "userId") values ('s-old', now() - interval '1 day', 't1', now(), 'usr-p1-aaaaaaaaaaaa'), ('s-new', now() + interval '1 day', 't2', now(), 'usr-p1-aaaaaaaaaaaa')`);
  await query(`insert into verification (id, identifier, value, "expiresAt") values ('v-old', 'x', 'y', now() - interval '1 day'), ('v-new', 'x', 'y', now() + interval '1 day')`);

  const first = await runRetentionPurge(sql, NOW);
  assert.deepEqual(first, { messages_deleted: 2, flags_deleted: 1, report_text_purged: 1, matches_deleted: 1, sessions_deleted: 1, login_tokens_deleted: 1 });
  // Messages: only the one in a match that ended 31 days ago and has no flag. The flagged one waits for its flag.
  assert.deepEqual((await query(`select id from messages order by id`)).map((r) => r.id), ["x-29", "x-31f", "x-live"], "x-31 (31 days, unflagged) and x-erased (flag just went) are gone");
  // Reports: only the 91 day one lost its copied text; the held one and the 89 day one kept theirs.
  const reps = Object.fromEntries((await query(`select id, context from reports`)).map((r) => [r.id, r.context]));
  assert.deepEqual(JSON.parse(reps["r-91"]), { level: "high", purged: true });
  assert.equal(JSON.parse(reps["r-89"]).note, "private note");
  assert.equal(JSON.parse(reps["r-hold"]).note, "private note");
  assert.deepEqual((await query(`select id from message_flags order by id`)).map((r) => r.id), ["f-89"]);
  assert.deepEqual((await query(`select id from "session" order by id`)).map((r) => r.id), ["s-new"]);
  assert.deepEqual((await query(`select id from verification order by id`)).map((r) => r.id), ["v-new"]);
  assert.ok((await query(`select id from matches`)).some((r) => r.id === "m-31"), "an ordinary ended match is never deleted: one match per pair, ever");

  // The erased match lost its last message when its flag went, so it was removed in the same run; the recent one waits.
  assert.deepEqual((await query(`select id from matches where id like 'm-erased%' order by id`)).map((r) => r.id), ["m-erased-recent"]);
  // Run again: nothing more to do.
  const zero = { messages_deleted: 0, flags_deleted: 0, report_text_purged: 0, matches_deleted: 0, sessions_deleted: 0, login_tokens_deleted: 0 };
  assert.deepEqual(await runRetentionPurge(sql, NOW), zero);
  assert.deepEqual(await runRetentionPurge(sql, NOW), zero);
  assert.equal((await query(`select count(*)::int as n from events where name = 'retention_purge'`))[0].n, 3, "each run is recorded");

  // Later, the 89 day flag ages out, and in the same run the message it was holding goes too.
  const later = new Date(NOW.getTime() + 2 * 86_400_000);
  const third = await runRetentionPurge(sql, later);
  assert.deepEqual([third.flags_deleted, third.report_text_purged, third.messages_deleted], [1, 1, 2], "the flagged message, and x-29 which is now 31 days past its match");
  assert.deepEqual((await query(`select id from messages`)).map((r) => r.id), ["x-live"]);
  assert.equal((await runRetentionPurge(sql, later)).messages_deleted, 0);
  await db.close();
});

test("the purge boundary is exact at 30 and 90 days", async () => {
  const { db, query, sql, person } = await freshDb();
  await person("usr-b1-aaaaaaaaaaaa");
  await query(`insert into matches (id, user_a_id, user_b_id, level_a, level_b, active, ended_at) values ('m-a', 'usr-b1-aaaaaaaaaaaa', 'z1', 'standard', 'standard', false, $1), ('m-b', 'usr-b1-aaaaaaaaaaaa', 'z2', 'standard', 'standard', false, $2)`, [ago(29.99), ago(30.01)]);
  await query(`insert into messages (id, match_id, sender_id, body) values ('x-a', 'm-a', 'z1', 't'), ('x-b', 'm-b', 'z2', 't')`);
  await runRetentionPurge(sql, NOW);
  assert.deepEqual((await query(`select id from messages`)).map((r) => r.id), ["x-a"]);
  await db.close();
});

// ------------------------------------------------------------ end of the beta

test("anonymising every event keeps all the figures and leaves no real id behind, and the accounts are untouched", async () => {
  const { db, query, sql, dash, events } = await history();
  await sql.query(`update profiles set updated_at = '2026-10-01T00:00:00Z'`);
  const before = await dash();
  const result = await anonymiseAllEvents(sql);
  assert.ok(result.people >= 4 && result.events_changed > 10);
  for (const id of [A, B, C, D]) assert.deepEqual((await whereIs(query, id)).filter((t) => t === "events"), [], id);
  assert.equal((await query(`select count(*)::int as n from profiles where user_id = $1`, [A]))[0].n, 1, "accounts and messages are not touched");
  assert.equal((await query(`select count(*)::int as n from messages`))[0].n, 2);
  // Demo and sample ids are not people and stay as they are.
  assert.ok(JSON.stringify(await events()).includes("sample-sam"));
  // The figures that matter do not move.
  const after = await dash();
  const flat = (d) => d.sections.filter((s) => ["1", "5", "6", "7", "8"].includes(s.id)).map((s) => [s.id, s.metrics.map((x) => [x.id, x.value]), s.tables.filter((t) => t.id !== "per_tester" && t.id !== "profiles").map((t) => t.rows.map((r) => r.cells.map((c) => c.value)))]);
  assert.deepEqual(flat(after), flat(before));
  assert.equal(after.sections[0].metrics.find((x) => x.id === "testers").value, before.sections[0].metrics.find((x) => x.id === "testers").value);
  // A second run finds no one left to anonymise.
  assert.equal((await anonymiseAllEvents(sql)).events_changed, 0);
  await db.close();
});

test("deleting every tester account removes the people and leaves the demo and sample profiles", async () => {
  const { db, query, sql } = await history();
  await query(`insert into profiles (user_id, display_name, age, city, intent, is_sample) values ('demo-1', 'Demo', 30, 'London', 'dating', true) on conflict do nothing`);
  const result = await deleteAllTesterAccounts(sql, NOW);
  assert.equal(result.deleted, 4);
  assert.deepEqual((await query(`select user_id from profiles order by user_id`)).map((r) => r.user_id), ["demo-1", "sample-casey", "sample-jordan", "sample-morgan", "sample-sam"], "the demo profile and the four built-in sample profiles stay");
  for (const id of [A, B, C, D]) assert.deepEqual(await whereIs(query, id), [], id);
  assert.deepEqual(await integrityProblems(query), []);
  await db.close();
});

// ------------------------------------------------- the migration and the wiring

test("migration 0021 only adds, and ends the matches that were already ended from today", async () => {
  const db = new PGlite();
  const files = readdirSync(join(ROOT, "migrations")).filter((f) => f.endsWith(".sql")).sort();
  for (const f of files) {
    if (f >= "0021") break;
    await db.exec(readFileSync(join(ROOT, "migrations", f), "utf8"));
  }
  await db.query(`insert into matches (id, user_a_id, user_b_id, level_a, level_b, active) values ('old-ended', 'a', 'b', 's', 's', false), ('old-live', 'c', 'd', 's', 's', true)`);
  await db.query(`insert into reports (id, reporter_id, reported_id, reason, context) values ('r', 'p1', 'p2', 'Spam', 'x')`).catch(() => undefined);
  const sqlText = readFileSync(join(ROOT, "migrations", "0021_retention.sql"), "utf8");
  await db.exec(sqlText);
  await db.exec(sqlText);
  const rows = Object.fromEntries((await db.query(`select id, ended_at from matches`)).rows.map((r) => [r.id, r.ended_at]));
  assert.notEqual(rows["old-ended"], null, "an already-ended match gets a full 30 days from now");
  assert.equal(rows["old-live"], null);
  await db.exec(`insert into profiles (user_id, display_name, age, city, intent) values ('zz', 'z', 30, 'x', 'dating')`).catch(() => undefined);
  await db.query(`insert into reports (id, reporter_id, reported_id, reason) values ('r2', 'erased-1', 'erased-2', 'Spam')`);
  assert.equal((await db.query(`select hold from reports where id = 'r2'`)).rows[0].hold, false, "a report may point at an erased token");
  await db.close();
});

test("the two places that end a match record when", () => {
  for (const file of ["src/lib/intents-unmatch.ts", "src/lib/intents-safety.ts"]) {
    assert.ok(/set active = false, ended_at = now\(\)/.test(readFileSync(join(ROOT, file), "utf8")), file);
  }
});

// ------------------------------------------------------------- the notice

test("the notice is recorded once per version, and a new version asks again", async () => {
  const { db, query } = await freshDb();
  assert.equal(await noticeAccepted(query, A), false);
  assert.equal(await acceptNotice(query, A), true);
  assert.equal(await acceptNotice(query, A), false, "accepting twice records once");
  assert.equal(await noticeAccepted(query, A), true);
  assert.equal(await noticeAccepted(query, A, "a-later-version"), false, "changed wording means asking again");
  assert.equal(await noticeAccepted(query, B), false, "and it is per person");
  assert.equal((await query(`select count(*)::int as n from consents`))[0].n, 1);
  assert.match(NOTICE_VERSION, /draft/, "the version says draft until the owner signs the wording off");
  await db.close();
});

test("no profile is created without the agreement, and the app asks before anything else", () => {
  const fn = readFileSync(join(ROOT, "src/lib/intents.functions.ts"), "utf8");
  const save = fn.slice(fn.indexOf("export const saveProfile"), fn.indexOf("export const saveDetails"));
  assert.ok(save.indexOf("noticeAccepted(") > -1 && save.indexOf("noticeAccepted(") < save.indexOf("insert into profiles"), "checked before the profile is inserted");
  const me = fn.slice(fn.indexOf("export const getMe"), fn.indexOf("export const acceptPrivacyNotice"));
  assert.equal((me.match(/noticeAccepted: accepted/g) ?? []).length, 2, "both answers say whether the notice is accepted");
  const ui = readFileSync(join(ROOT, "src/routes/index.tsx"), "utf8");
  assert.ok(ui.indexOf("<NoticeGate") > -1 && ui.indexOf("<NoticeGate") < ui.indexOf("<Onboarding onDone"), "the notice comes before the profile form");
});

test("the notice wording keeps to the copy rules and states the real retention periods", () => {
  const keys = Object.keys(COPY.standard).filter((k) => k.startsWith("notice"));
  assert.ok(keys.length >= 10);
  const text = keys.map((k) => COPY.standard[k]).join(" ");
  assert.ok(!/\b(boost|top|bid|spent|gold|maximum|rank)\b/i.test(text), "no banned words");
  assert.ok(text.includes(`${MESSAGE_DAYS_AFTER_MATCH_ENDS} days`) && text.includes(`${REPORT_TEXT_DAYS} days`), "the periods in the notice are the ones in the code");
  assert.ok(COPY.standard.noticeWhoSees.includes("The person running this test can see"), "says who can see it");
  assert.ok(/attracted/.test(COPY.standard.noticePreferences), "says what gender and who you want to see can reveal");
  for (const k of keys) assert.ok(COPY.standard[k].split(/[.!?]/).every((sentence) => sentence.trim().split(/\s+/).length <= 32), `${k}: short sentences`);
});

// -------------------------------------------------------------- the exports

test("alias exports carry no id and no display name, and leave demo and sample ids alone", async () => {
  const map = aliasMap([{ id: A, alias: "Tester 1" }, { id: B, alias: "Tester 2" }, { id: "short1", alias: "Tester 3" }]);
  const row = aliasEventRow({
    user_id: A,
    subject_id: B,
    props: { profile_id: "demo-1", items: [{ id: B }, { id: "demo-2" }], interest_id: `seed-${A}`, dedupe_key: `profile_viewed:sess-x:${A}:${B}`, short: "short1", prefix: "short12", text: "short1 inside a sentence" },
  }, map);
  assert.deepEqual([row.user_id, row.subject_id], ["Tester 1", "Tester 2"]);
  assert.deepEqual(row.props, {
    profile_id: "demo-1",
    items: [{ id: "Tester 2" }, { id: "demo-2" }],
    interest_id: "seed-Tester 1",
    dedupe_key: "profile_viewed:sess-x:Tester 1:Tester 2",
    short: "Tester 3",
    prefix: "short12",
    text: "short1 inside a sentence",
  }, "a short id is replaced only as a whole value, never inside other text");
  assert.equal(aliasText("no ids here", map), "no ids here");
  assert.equal(aliasLabel("Name leaver · " + A, [{ id: A, alias: "Tester 1", name: "Name leaver" }]), "Tester 1");
  assert.equal(aliasLabel("Tester 1 (Name leaver)", [{ id: A, alias: "Tester 1", name: "Name leaver" }]), "Tester 1");
});

test("the aliased metrics file has no id or display name; the full file does", async () => {
  const { db, query, dash } = await history();
  const people = await query(`select user_id as id, display_name as name from profiles where is_sample = false order by created_at, user_id`);
  const d = await dash();
  d.filters.testers = [A];
  const full = metricsCsv(d);
  const aliased = metricsCsv(d, { alias: true });
  assert.ok(full.includes(A), "the owner's file names the tester in the filters");
  for (const p of people) {
    assert.ok(!aliased.includes(p.id), `no id: ${p.id}`);
    assert.ok(!aliased.includes(p.name), `no name: ${p.name}`);
  }
  assert.equal(aliased.trim().split("\n").length, full.trim().split("\n").length, "same rows, same figures");
  await db.close();
});

test("the dashboard shows when the clean-up last ran and who has not agreed, and warns when it is stale", async () => {
  const base = { events: [], seeds: [], testers: [], profiles: [], integrity: null, filters: defaultFilters(NOW), now: NOW };
  const get = (d, id) => d.sections[0].metrics.find((x) => x.id === id);
  const fresh = buildDashboard({ ...base, retention: { lastPurgeAt: new Date(NOW.getTime() - 3_600_000).toISOString(), withoutAgreement: 0 } });
  assert.equal(get(fresh, "warn_no_purge"), undefined);
  assert.equal(get(fresh, "warn_no_agreement"), undefined);
  assert.equal(get(fresh, "without_agreement").value, 0);
  assert.ok(get(fresh, "last_purge").value.startsWith(new Date(NOW.getTime() - 3_600_000).toISOString().slice(0, 13)));
  const stale = buildDashboard({ ...base, retention: { lastPurgeAt: new Date(NOW.getTime() - 3 * 86_400_000).toISOString(), withoutAgreement: 2 } });
  assert.ok(get(stale, "warn_no_purge") && get(stale, "warn_no_agreement"));
  const never = buildDashboard({ ...base, retention: { lastPurgeAt: null, withoutAgreement: 0 } });
  assert.ok(get(never, "warn_no_purge"), "never having run is a warning");
  assert.equal(get(never, "last_purge").value, null);
});

test("the daily job runs the purge after expiry, on the same secret, and a purge failure cannot hide the expiry result", () => {
  const route = readFileSync(join(ROOT, "src/routes/api/cron/expire.ts"), "utf8");
  assert.ok(route.indexOf("runExpiryJob(") < route.indexOf("runRetentionPurge("), "expiry first");
  assert.ok(route.indexOf("if (!result.ok)") < route.indexOf("runRetentionPurge("), "after the secret has been checked");
  assert.ok(/try \{[^}]*runRetentionPurge/.test(route) && route.includes("purge_error"), "wrapped, and reported");
  assert.ok(route.includes("expired: result.expired"), "expiry is still reported");
});

// --------------------------------------------- the two command-line operations

const run = promisify(execFile);
const url = process.env.TEST_DATABASE_URL;
const hasTestDb = Boolean(url && url.toLowerCase().includes("test"));

async function script(name, args) {
  try {
    const { stdout, stderr } = await run(process.execPath, ["--experimental-strip-types", "--no-warnings", join(ROOT, "scripts", name), ...args], { cwd: ROOT, env: { ...process.env, DATABASE_URL: url } });
    return { code: 0, out: stdout + stderr };
  } catch (error) {
    return { code: error.code, out: `${error.stdout ?? ""}${error.stderr ?? ""}` };
  }
}

test("account:delete does a dry run by default, deletes with --yes, and refuses what it cannot find", { skip: !hasTestDb && "TEST_DATABASE_URL is not set" }, async () => {
  const pool = new pg.Pool({ connectionString: url, max: 2 });
  const q = async (text, params = []) => (await pool.query(text, params)).rows;
  const id = `usr-cli-${crypto.randomUUID().replaceAll("-", "").slice(0, 16)}`;
  const email = `${id}@example.com`;
  try {
    await q(`insert into profiles (user_id, display_name, age, city, intent) values ($1, 'Cli Person', 30, 'London', 'dating')`, [id]);
    await q(`insert into token_accounts (user_id, balance, daily_spend, day_key) values ($1, 10, 0, '2026-11-01')`, [id]);
    await q(`insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt") values ($1, 'Cli Person', $2, true, now(), now())`, [id, email]);
    await q(`insert into events (id, name, user_id, subject_id, props) values ($1, 'sign_in', $2, $2, $3::jsonb)`, [`evt-${id}`, id, JSON.stringify({ user_id: id })]);

    const none = await script("account-delete.mjs", []);
    assert.equal(none.code, 2);
    assert.match(none.out, /Usage/);

    const dry = await script("account-delete.mjs", [email]);
    assert.equal(dry.code, 0, dry.out);
    assert.match(dry.out, /DRY RUN\. Nothing was changed/);
    assert.match(dry.out, /profiles: 1/);
    assert.equal((await q(`select count(*)::int as n from profiles where user_id = $1`, [id]))[0].n, 1, "the dry run changed nothing");
    assert.equal((await q(`select user_id from events where id = $1`, [`evt-${id}`]))[0].user_id, id);

    const done = await script("account-delete.mjs", [id, "--yes"]);
    assert.equal(done.code, 0, done.out);
    assert.match(done.out, /Deleted\. Their id in the event log is now erased-/);
    assert.match(done.out, /Neon's history/, "says what it cannot reach");
    assert.equal((await q(`select count(*)::int as n from profiles where user_id = $1`, [id]))[0].n, 0);
    assert.equal((await q(`select count(*)::int as n from "user" where id = $1`, [id]))[0].n, 0);
    assert.match((await q(`select user_id from events where id = $1`, [`evt-${id}`]))[0].user_id, /^erased-/);

    const again = await script("account-delete.mjs", [id, "--yes"]);
    assert.equal(again.code, 1);
    assert.match(again.out, /No such account/);
    const noEmail = await script("account-delete.mjs", ["nobody@example.com", "--yes"]);
    assert.equal(noEmail.code, 1);
    assert.match(noEmail.out, /No account with that email/);
  } finally {
    await q(`delete from events where id = $1 or props::text like $2`, [`evt-${id}`, `%${id}%`]).catch(() => undefined);
    await q(`delete from events where name = 'account_erased' and (props->'counts'->>'profiles')::int = 1 and created_at > now() - interval '5 minutes'`).catch(() => undefined);
    await q(`delete from token_accounts where user_id = $1`, [id]);
    await q(`delete from profiles where user_id = $1`, [id]);
    await q(`delete from "user" where id = $1`, [id]);
    await pool.end();
  }
});

test("beta:close never changes anything without --yes and --exported", { skip: !hasTestDb && "TEST_DATABASE_URL is not set" }, async () => {
  const pool = new pg.Pool({ connectionString: url, max: 2 });
  const count = async () => Number((await pool.query(`select count(*)::int as n from events where user_id like 'erased-%'`)).rows[0].n);
  try {
    const before = await count();
    assert.equal((await script("beta-close.mjs", [])).code, 2);
    assert.equal((await script("beta-close.mjs", ["something-else"])).code, 2);
    const noExport = await script("beta-close.mjs", ["anonymise-events", "--yes"]);
    assert.equal(noExport.code, 2);
    assert.match(noExport.out, /--exported/);
    for (const step of ["anonymise-events", "delete-accounts"]) {
      const dry = await script("beta-close.mjs", [step]);
      assert.equal(dry.code, 0, dry.out);
      assert.match(dry.out, /DRY RUN, nothing changed/);
    }
    assert.equal(await count(), before, "the dry runs rolled back");
  } finally {
    await pool.end();
  }
});

test("a deleted person's login stops working at once, not when the session cache expires", () => {
  const src = readFileSync(join(ROOT, "src/lib/auth/verify.server.ts"), "utf8");
  assert.ok(src.includes("authAccountExists"), "the check exists");
  assert.equal((src.match(/if \(!\(await authAccountExists\(user\.id\)\)\) throw new UnauthorizedError\(\);/g) ?? []).length, 2, "on both the ordinary and the owner-only path");
  const user = src.slice(src.indexOf("export async function requireUserId"), src.indexOf("export async function currentSessionId") > 0 ? src.indexOf("export async function currentSessionId") : undefined);
  assert.ok(user.indexOf("emailAllowed(") < user.indexOf("authAccountExists("), "after the allowlist, before the id is handed out");
});
