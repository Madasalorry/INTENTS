/**
 * The allocation code run against the real test database, with the clock under the test's control.
 * Nothing here changes a rule: each test states a locked rule (CLAUDE.md) and checks what is stored.
 */
import { expect, test } from "@playwright/test";
import { allocateInterest, expireDue, rollDay } from "../../../src/lib/intents-allocate.ts";
import { reciprocateInterest } from "../../../src/lib/intents-reciprocate.ts";
import { acct, db, mkUser, today } from "../../lib/backend.ts";
import { observe } from "../../lib/checks.ts";
import { maxSeq, q } from "../../lib/db.ts";
import { Events } from "../../lib/events.ts";
import { BADGE, COST } from "../../lib/rules.ts";

const DAY = 86_400_000;

test("every level costs its locked amount, in one atomic step with its three events", async () => {
  for (const level of ["standard", "high", "strong"] as const) {
    const s = await mkUser("s"), r = await mkUser("r");
    const seq = await maxSeq();
    const res = await allocateInterest(db(), s, r, level);
    expect(res).toMatchObject({ ok: true, code: 201, cost: COST[level], balance_after: 10 - COST[level], daily_spend_after: COST[level], level });
    expect(await acct(s)).toMatchObject({ balance: 10 - COST[level], daily_spend: COST[level] });
    const row = (await q(`select * from interests where sender_id=$1`, [s]))[0]!;
    expect([row.level, Number(row.cost), row.status]).toEqual([level, COST[level], "pending"]);
    const ev = await Events.since(seq, [s, r]);
    expect(ev.named("tokens_spent")).toHaveLength(1);
    expect(ev.one("interest_received").props.badge_shown).toBe(BADGE[level]);
    expect(ev.one("tokens_spent").props).toMatchObject({ balance_before: 10, balance_after: 10 - COST[level], daily_spend_before: 0, daily_spend_after: COST[level] });
  }
});

test("the daily spend cap is 10 even after refunds; a refund returns tokens but not spend", async () => {
  const s = await mkUser("cap"), r1 = await mkUser("r"), r2 = await mkUser("r"), r3 = await mkUser("r");
  const now = new Date();
  expect((await allocateInterest(db(), s, r1, "strong", now)).ok).toBe(true);
  expect((await allocateInterest(db(), s, r2, "strong", now)).ok).toBe(true);
  expect(await acct(s)).toMatchObject({ balance: 0, daily_spend: 10 });
  // both interests expire a week later; the day is still "today" for the account, so spend stays 10
  await q(`update interests set expires_at = $2 where sender_id = $1`, [s, new Date(now.getTime() - 1000).toISOString()]);
  const refunds = await expireDue(db(), now);
  expect(refunds.map((x) => x.refunded).sort()).toEqual([5, 5]);
  expect(await acct(s), "balance back to 10, daily_spend unchanged").toMatchObject({ balance: 10, daily_spend: 10 });
  const seq = await maxSeq();
  const blocked = await allocateInterest(db(), s, r3, "standard", now);
  expect(blocked).toEqual({ ok: false, code: 429, error: "daily_spend_cap" });
  expect(await acct(s)).toMatchObject({ balance: 10, daily_spend: 10 });
  const ev = await Events.since(seq, [s]);
  expect(ev.count("daily_spend_limit_reached")).toBe(1);
  expect(ev.count("tokens_spent")).toBe(0);
});

test("the UTC reset is hard: new day means exactly 10 tokens and 0 spent, no rollover, not even of a refund surplus", async () => {
  const s = await mkUser("roll", { balance: 3, spend: 7, day: "2026-12-01" });
  const seq = await maxSeq();
  // one second before UTC midnight is still the old day: nothing rolls
  expect(await rollDay(db().query, s, new Date("2026-12-01T23:59:59.999Z"))).toBe(false);
  expect(await acct(s)).toMatchObject({ balance: 3, daily_spend: 7, day_key: "2026-12-01" });
  // at UTC midnight it rolls once
  expect(await rollDay(db().query, s, new Date("2026-12-02T00:00:00.000Z"))).toBe(true);
  expect(await acct(s), "3 unspent tokens do not roll over: the balance is 10, not 13").toMatchObject({ balance: 10, daily_spend: 0, day_key: "2026-12-02" });
  // again the same day: no second grant
  expect(await rollDay(db().query, s, new Date("2026-12-02T12:00:00Z"))).toBe(false);
  const grants = (await Events.since(seq, [s])).named("tokens_granted");
  expect(grants).toHaveLength(1);
  expect(grants[0]!.props).toMatchObject({ user_id: s, amount: 10, balance_after: 10 });

  const surplus = await mkUser("sur", { balance: 14, spend: 10, day: "2026-12-01" });
  await rollDay(db().query, surplus, new Date("2026-12-02T00:00:00Z"));
  expect(await acct(surplus), "a refund surplus above 10 does not roll over (owner decision 2026-11-20): the new day starts at exactly 10").toMatchObject({ balance: 10, daily_spend: 0 });
});

test("a spend on a new UTC day rolls first, then spends from the fresh 10", async () => {
  const s = await mkUser("newday", { balance: 0, spend: 10, day: "2026-12-01" }), r = await mkUser("r");
  const res = await allocateInterest(db(), s, r, "strong", new Date("2026-12-02T00:00:01Z"));
  expect(res).toMatchObject({ ok: true, balance_after: 5, daily_spend_after: 5 });
  expect(await acct(s)).toMatchObject({ balance: 5, daily_spend: 5, day_key: "2026-12-02" });
});

test("one pending interest per pair: parallel duplicates spend once", async () => {
  const s = await mkUser("dup"), r = await mkUser("r");
  const seq = await maxSeq();
  const results = await Promise.all(Array.from({ length: 6 }, () => allocateInterest(db(), s, r, "high")));
  expect(results.filter((x) => x.ok)).toHaveLength(1);
  for (const x of results.filter((x) => !x.ok)) expect(x).toMatchObject({ ok: false, code: 409, error: "active_interest_exists" });
  expect(await acct(s)).toMatchObject({ balance: 7, daily_spend: 3 });
  expect(await q(`select 1 from interests where sender_id=$1 and recipient_id=$2`, [s, r])).toHaveLength(1);
  const ev = await Events.since(seq, [s, r]);
  expect(ev.count("tokens_spent")).toBe(1);
  expect(ev.count("interest_sent")).toBe(1);
  expect(ev.count("interest_received")).toBe(1);
});

test("parallel sends to different people never overspend the day", async () => {
  const s = await mkUser("par");
  const rs = await Promise.all(Array.from({ length: 6 }, () => mkUser("r")));
  const results = await Promise.all(rs.map((r) => allocateInterest(db(), s, r, "high")));
  expect(results.filter((x) => x.ok), "3 x 3 = 9 fits, a 4th (12) does not").toHaveLength(3);
  for (const x of results.filter((x) => !x.ok)) expect(x).toMatchObject({ ok: false, code: 429, error: "daily_spend_cap" });
  expect(await acct(s)).toMatchObject({ balance: 1, daily_spend: 9 });
});

test("expiry: refunds the original cost exactly once, only after the 7 days, never changing daily spend", async () => {
  const s = await mkUser("exp"), r = await mkUser("r");
  const t0 = new Date("2026-12-01T10:00:00Z");
  const res = await allocateInterest(db(), s, r, "high", t0);
  expect(res.ok && new Date(res.expires_at).getTime() - t0.getTime()).toBe(7 * DAY);
  // The row's created_at is the database clock; line it up with the simulated clock so days_alive is meaningful.
  await q(`update interests set created_at = $2 where sender_id = $1`, [s, t0.toISOString()]);
  const expires = new Date(t0.getTime() + 7 * DAY);
  // expireDue sweeps every pending interest; other tests' interests may expire at these simulated
  // times too, so only this sender's rows are checked.
  const mine = (rows: { senderId: string }[]) => rows.filter((x) => x.senderId === s);
  expect(mine(await expireDue(db(), expires)), "at the exact expiry instant it is not yet expired").toEqual([]);
  expect((await q(`select status from interests where sender_id=$1`, [s]))[0]!.status).toBe("pending");
  const seq = await maxSeq();
  const later = new Date(expires.getTime() + 1);
  const [a, b, c] = await Promise.all([expireDue(db(), later), expireDue(db(), later), expireDue(db(), later)]);
  expect(mine(a).length + mine(b).length + mine(c).length, "three parallel runs refund once").toBe(1);
  expect(await acct(s)).toMatchObject({ balance: 10, daily_spend: 3 });
  expect(mine(await expireDue(db(), later))).toEqual([]);
  const ev = await Events.since(seq, [s, r]);
  expect(ev.one("tokens_refunded").props).toMatchObject({ amount_refunded: 3, balance_before: 7, balance_after: 10, reason: "expired", level: "high" });
  expect(ev.one("interest_expired").props.days_alive).toBe(7);
});

test("refused sends write a rejection and spend nothing: unknown level, self, unknown recipient", async () => {
  const s = await mkUser("rej");
  const seq = await maxSeq();
  expect(await allocateInterest(db(), s, "ghost-id", "standard")).toMatchObject({ ok: false, code: 400, error: "invalid_recipient" });
  expect(await allocateInterest(db(), s, s, "standard")).toMatchObject({ ok: false, code: 400, error: "cannot_interest_self" });
  expect(await allocateInterest(db(), s, await mkUser("r"), "huge")).toMatchObject({ ok: false, code: 400, error: "unknown_level" });
  expect(await acct(s)).toMatchObject({ balance: 10, daily_spend: 0 });
  expect((await Events.since(seq, [s])).count("tokens_spent")).toBe(0);
});

test("reciprocate: the spend, both interests, the match and its events commit together; mixed levels; no refund", async () => {
  const s = await mkUser("a"), r = await mkUser("b");
  const first = await allocateInterest(db(), s, r, "strong");
  if (!first.ok) throw new Error("setup failed");
  const seq = await maxSeq();
  const res = await reciprocateInterest(db(), r, first.interest_id, "standard");
  expect(res).toMatchObject({ ok: true, refunded: false });
  expect(await acct(r)).toMatchObject({ balance: 9, daily_spend: 1 });
  expect(await acct(s)).toMatchObject({ balance: 5, daily_spend: 5 });
  const m = (await q(`select * from matches where user_a_id=$1 and user_b_id=$2`, [s, r]))[0]!;
  expect([m.level_a, m.level_b, m.active]).toEqual(["strong", "standard", true]);
  expect((await q(`select status from interests where sender_id in ($1,$2) order by created_at`, [s, r])).map((x) => x.status)).toEqual(["matched", "matched"]);
  // answered twice: nothing more is spent
  expect(await reciprocateInterest(db(), r, first.interest_id, "standard")).toMatchObject({ ok: false, code: 404 });
  expect(await acct(r)).toMatchObject({ balance: 9, daily_spend: 1 });
  const ev = await Events.since(seq, [s, r]);
  expect(ev.count("match_created")).toBe(1);
  expect(ev.count("tokens_refunded")).toBe(0);
});

test("database constraints back the rules: one match per pair, ever; cost must equal the level's cost", async () => {
  const a = await mkUser("a"), b = await mkUser("b");
  await q(`insert into matches (id, user_a_id, user_b_id, level_a, level_b) values ($1,$2,$3,'standard','standard')`, [`m-${a}`, a, b]);
  await expect(q(`insert into matches (id, user_a_id, user_b_id, level_a, level_b) values ($1,$2,$3,'high','high')`, [`m2-${a}`, b, a]), "reverse order is the same pair").rejects.toThrow(/matches_one_per_pair|duplicate/);
  await expect(q(`insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at) values ($1,$2,$3,'strong',1,'pending', now())`, [`i-${a}`, a, b]), "a Strong interest cannot cost 1").rejects.toThrow(/interests_level_cost_check/);
  // Not a stated rule, but worth knowing: does the database itself refuse a negative balance?
  const negative = await q(`update token_accounts set balance = -1 where user_id = $1 returning user_id`, [a]).then(() => true, () => false);
  if (negative) {
    await q(`update token_accounts set balance = 10 where user_id = $1`, [a]);
    observe("database", "token_accounts has no CHECK constraint on balance >= 0 or daily_spend <= 10: only the allocation code's UPDATE condition enforces them, so a stray write (a script or manual fix) could store a negative balance.");
  }
  // leave nothing behind that the whole-database audit would read as a real match
  await q(`delete from matches where id = $1`, [`m-${a}`]);
  void today;
});

test("two people sending to each other at the same moment, on real parallel connections: one succeeds, one is refused, one spend", async () => {
  for (let round = 0; round < 20; round += 1) {
    const a = await mkUser("mutA"), b = await mkUser("mutB");
    const seq = await maxSeq();
    const [x, y] = await Promise.all([allocateInterest(db(), a, b, "strong"), allocateInterest(db(), b, a, "high")]);
    expect([x, y].filter((r) => r.ok), `round ${round}: exactly one send succeeds`).toHaveLength(1);
    expect([x, y].find((r) => !r.ok)).toEqual({ ok: false, code: 409, error: "incoming_interest_exists" });
    expect(await q(`select 1 from interests where sender_id in ($1,$2)`, [a, b])).toHaveLength(1);
    const ev = await Events.since(seq, [a, b]);
    expect(ev.count("tokens_spent"), "one spend event").toBe(1);
    expect(ev.count("interest_rejected")).toBe(1);
    // the refused person spent nothing and can answer with interest back, which matches
    const loser = x.ok ? b : a;
    expect(await acct(loser)).toMatchObject({ balance: 10, daily_spend: 0 });
    const pending = (await q(`select id from interests where sender_id in ($1,$2)`, [a, b]))[0]!.id;
    expect((await reciprocateInterest(db(), loser, pending, "standard")).ok).toBe(true);
  }
});

test("a block or a report closes the pair for sends, both ways, with a neutral answer and no spend", async () => {
  const a = await mkUser("blkA"), b = await mkUser("blkB"), c = await mkUser("rptC"), d = await mkUser("rptD");
  const seq = await maxSeq();
  await q(`insert into blocks (blocker_id, blocked_id) values ($1,$2)`, [a, b]);
  await q(`insert into reports (id, reporter_id, reported_id, reason) values ($1,$2,$3,'Spam')`, [`rep-${c}`, c, d]);
  for (const [from, to] of [[a, b], [b, a], [c, d], [d, c]]) {
    expect(await allocateInterest(db(), from, to, "high")).toEqual({ ok: false, code: 409, error: "pair_unavailable" });
    expect(await acct(from)).toMatchObject({ balance: 10, daily_spend: 0 });
  }
  expect(await q(`select 1 from interests where sender_id in ($1,$2,$3,$4)`, [a, b, c, d])).toHaveLength(0);
  const ev = await Events.since(seq, [a, b, c, d]);
  expect(ev.named("interest_rejected").map((e) => e.props.reason)).toEqual(["pair_blocked", "pair_blocked", "pair_blocked", "pair_blocked"]);
  expect(ev.count("tokens_spent") + ev.count("interest_sent") + ev.count("interest_received")).toBe(0);
});
