/**
 * Whole-database audit. It runs after every journey, over everything the journeys (and the
 * demo seed) left behind, and checks the rules that must hold for EVERY row and EVERY event, not
 * just the ones a single journey looked at: missing, duplicated, mis-attributed or inconsistent
 * records, and rows that disagree with the events about them.
 */
import { readFileSync, existsSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { q, type Row } from "../../lib/db.ts";
import { SESSIONS_FILE } from "../../lib/tester.ts";
import { BADGE, COST } from "../../lib/rules.ts";
import { observe } from "../../lib/checks.ts";
import { exportedEvents, expectedSynthetic } from "../../lib/autopilot.ts";

const isSeed = (id: unknown) => typeof id === "string" && id.startsWith("seed-");
const isTestRow = (id: unknown) => typeof id === "string" && !id.startsWith("demo-") && !id.startsWith("sample-");
const list = (rows: unknown[], n = 8) => JSON.stringify(rows.slice(0, n));

let events: Row[] = [];
let interests: Row[] = [];
test.beforeAll(async () => {
  events = await q(`select * from events order by seq`);
  interests = await q(`select * from interests`);
});

const byInterest = (name: string) => {
  const m = new Map<string, Row[]>();
  for (const e of events.filter((x) => x.name === name)) {
    const id = String(e.props.interest_id ?? e.props.original_interest_id);
    m.set(id, [...(m.get(id) ?? []), e]);
  }
  return m;
};

test.describe("database consistency", () => {
  test("token accounts stay inside the rules: balance >= 0, 0 <= daily spend <= 10", async () => {
    const bad = await q(`select user_id, balance, daily_spend from token_accounts where balance < 0 or daily_spend < 0 or daily_spend > 10`);
    expect(bad, `accounts outside the rules: ${list(bad)}`).toEqual([]);
  });

  test("every interest's cost equals its level's cost, and every status is a known one", async () => {
    const bad = interests.filter((i) => COST[i.level as keyof typeof COST] !== Number(i.cost));
    expect(bad.map((i) => [i.id, i.level, i.cost])).toEqual([]);
    // blocked_closed: a pending interest closed by a block (src/lib/intents-safety.ts)
    const known = new Set(["pending", "matched", "dismissed", "expired", "unmatched", "closed", "blocked", "blocked_closed"]);
    const unknown = interests.filter((i) => !known.has(String(i.status)));
    expect(unknown.map((i) => [i.id, i.status]), "unrecognised interest statuses").toEqual([]);
  });

  test("at most one pending interest per sender and recipient, and one match per pair, ever", async () => {
    const pend = await q(`select sender_id, recipient_id, count(*)::int n from interests where status='pending' group by 1,2 having count(*) > 1`);
    expect(pend).toEqual([]);
    const pairs = await q(`select least(user_a_id,user_b_id) a, greatest(user_a_id,user_b_id) b, count(*)::int n from matches group by 1,2 having count(*) > 1`);
    expect(pairs).toEqual([]);
  });

  test("matches agree with their interests: active means both matched, ended means both unmatched", async () => {
    const rows = await q(`
      select m.id, m.active,
        (select array_agg(i.status order by i.sender_id) from interests i
          where (i.sender_id = m.user_a_id and i.recipient_id = m.user_b_id) or (i.sender_id = m.user_b_id and i.recipient_id = m.user_a_id)
            and i.status in ('matched','unmatched','pending')) statuses
      from matches m`);
    const bad = rows.filter((r) => {
      const s: string[] = r.statuses ?? [];
      return r.active ? s.some((x) => x === "unmatched") : s.some((x) => x === "matched");
    });
    expect(bad.map((r) => [r.id, r.active, r.statuses])).toEqual([]);
  });

  test("a user's token balance equals their event trail: grants, spends and refunds add up", async () => {
    const accounts = await q(`select user_id, balance, daily_spend from token_accounts`);
    const problems: string[] = [];
    for (const a of accounts) {
      if (!isTestRow(a.user_id)) continue;
      const trail = events.filter((e) => e.user_id === a.user_id && ["tokens_spent", "tokens_refunded", "tokens_granted"].includes(e.name));
      if (trail.length === 0) continue;
      let expected: number | null = null;
      for (const e of trail) {
        const p = e.props;
        if (e.name === "tokens_granted") expected = Number(p.balance_after);
        else {
          if (expected !== null && Number(p.balance_before) !== expected) problems.push(`${a.user_id}: ${e.name} seq ${e.seq} starts at ${p.balance_before}, previous event ended at ${expected}`);
          expected = Number(p.balance_after);
        }
      }
      if (expected !== null && Number(a.balance) !== expected) problems.push(`${a.user_id}: stored balance ${a.balance} but last event says ${expected}`);
    }
    expect(problems, problems.join("\n")).toEqual([]);
  });
});

test.describe("analytics: every action is recorded once", () => {
  test("every real interest has exactly one tokens_spent, interest_sent and interest_received, with matching values", async () => {
    const spent = byInterest("tokens_spent"), sent = byInterest("interest_sent"), got = byInterest("interest_received");
    const problems: string[] = [];
    for (const i of interests.filter((x) => !isSeed(x.id) && isTestRow(x.sender_id))) {
      for (const [label, m] of [["tokens_spent", spent], ["interest_sent", sent], ["interest_received", got]] as const) {
        const n = m.get(String(i.id))?.length ?? 0;
        if (n !== 1) problems.push(`interest ${i.id}: ${n} ${label} events (expected 1)`);
      }
      const s = spent.get(String(i.id))?.[0], se = sent.get(String(i.id))?.[0], r = got.get(String(i.id))?.[0];
      if (s && (Number(s.props.cost) !== Number(i.cost) || s.props.user_id !== i.sender_id || s.props.profile_id !== i.recipient_id)) problems.push(`interest ${i.id}: tokens_spent disagrees with the row`);
      if (s && Number(s.props.balance_before) - Number(s.props.cost) !== Number(s.props.balance_after)) problems.push(`interest ${i.id}: balance_before - cost != balance_after`);
      if (s && Number(s.props.daily_spend_before) + Number(s.props.cost) !== Number(s.props.daily_spend_after)) problems.push(`interest ${i.id}: daily spend arithmetic`);
      if (se && (se.props.level !== i.level || Number(se.props.cost) !== Number(i.cost))) problems.push(`interest ${i.id}: interest_sent disagrees with the row`);
      if (r && (r.props.badge_shown !== BADGE[i.level as keyof typeof BADGE] || r.props.recipient_id !== i.recipient_id || r.props.sender_id !== i.sender_id)) problems.push(`interest ${i.id}: interest_received disagrees with the row`);
    }
    expect(problems, problems.slice(0, 15).join("\n")).toEqual([]);
  });

  test("no spend or interest event exists without its interest row", async () => {
    const ids = new Set(interests.map((i) => String(i.id)));
    const orphans = events.filter((e) => ["tokens_spent", "interest_sent", "interest_received"].includes(e.name) && !ids.has(String(e.props.interest_id)));
    expect(orphans.map((e) => [e.name, e.props.interest_id])).toEqual([]);
  });

  test("every expired interest was refunded exactly once, for its own cost, with one interest_expired", async () => {
    const exp = byInterest("interest_expired"), ref = byInterest("tokens_refunded");
    const problems: string[] = [];
    for (const i of interests.filter((x) => x.status === "expired")) {
      const e = exp.get(String(i.id))?.length ?? 0, r = ref.get(String(i.id)) ?? [];
      if (e !== 1) problems.push(`${i.id}: ${e} interest_expired`);
      if (r.length !== 1) problems.push(`${i.id}: ${r.length} tokens_refunded`);
      else if (Number(r[0]!.props.amount_refunded) !== Number(i.cost)) problems.push(`${i.id}: refunded ${r[0]!.props.amount_refunded}, cost ${i.cost}`);
    }
    // and no refund for an interest that is not expired
    const status = new Map(interests.map((i) => [String(i.id), String(i.status)]));
    for (const [id] of ref) if (status.get(id) !== "expired") problems.push(`${id}: refunded but status ${status.get(id)}`);
    expect(problems, problems.join("\n")).toEqual([]);
  });

  test("every match has one match_created and one interest_reciprocated; every reciprocal spend is marked", async () => {
    const created = events.filter((e) => e.name === "match_created");
    const recips = events.filter((e) => e.name === "interest_reciprocated");
    const matches = await q(`select id, user_a_id, user_b_id from matches`);
    const problems: string[] = [];
    for (const m of matches) {
      const n = created.filter((e) => e.props.match_id === m.id).length;
      if (n !== 1) problems.push(`match ${m.id}: ${n} match_created events`);
    }
    for (const e of created) if (!matches.some((m) => m.id === e.props.match_id)) problems.push(`match_created for unknown match ${e.props.match_id}`);
    const dup = new Map<string, number>();
    for (const e of recips) dup.set(String(e.props.original_interest_id), (dup.get(String(e.props.original_interest_id)) ?? 0) + 1);
    for (const [id, n] of dup) if (n !== 1) problems.push(`interest ${id} reciprocated ${n} times`);
    for (const e of events.filter((x) => x.name === "tokens_spent" && x.props.reciprocal === true)) {
      if (!recips.some((r) => r.props.original_interest_id === e.props.original_interest_id)) problems.push(`reciprocal spend without interest_reciprocated: ${e.props.interest_id}`);
    }
    expect(problems, problems.join("\n")).toEqual([]);
  });

  test("one-off events are never duplicated: one dismissal, open, expiry, refund, session start, sign-out and notice per subject", async () => {
    const dupes = (name: string, key: (e: Row) => string) => {
      const seen = new Map<string, number>();
      for (const e of events.filter((x) => x.name === name)) seen.set(key(e), (seen.get(key(e)) ?? 0) + 1);
      return [...seen].filter(([, n]) => n > 1).map(([k, n]) => `${name} ${k} x${n}`);
    };
    const problems = [
      ...dupes("interest_dismissed", (e) => String(e.props.interest_id)),
      ...dupes("interest_opened", (e) => String(e.props.interest_id)),
      ...dupes("interest_expired", (e) => String(e.props.interest_id)),
      ...dupes("tokens_refunded", (e) => String(e.props.interest_id)),
      ...dupes("session_start", (e) => String(e.session_id)),
      ...dupes("sign_out", (e) => String(e.session_id)),
      ...dupes("notice_accepted", (e) => `${e.user_id}:${e.props.version}`),
      ...dupes("match_created", (e) => String(e.props.match_id)),
    ];
    expect(problems, problems.join("\n")).toEqual([]);
    const dedupe = await q(`select name, dedupe_key, count(*)::int n from events where dedupe_key is not null group by 1,2 having count(*) > 1`);
    expect(dedupe, "duplicate dedupe keys").toEqual([]);
  });

  test("a refused send never spends: no tokens_spent shares a moment with an interest_rejected for the same person and profile", async () => {
    const problems: string[] = [];
    for (const r of events.filter((e) => e.name === "interest_rejected")) {
      const clash = events.filter((e) => e.name === "tokens_spent" && e.seq === r.seq);
      if (clash.length) problems.push(`seq ${r.seq}`);
      if (!["active_interest_exists", "incoming_interest_exists", "already_matched", "unmatched_pair", "pair_dismissed", "pair_blocked", "insufficient_balance", "daily_spend_cap", "interest_not_pending"].includes(String(r.props.reason))) problems.push(`unknown reason ${r.props.reason}`);
    }
    expect(problems).toEqual([]);
    // each daily_spend_limit_reached has a matching daily_spend_cap rejection
    const caps = events.filter((e) => e.name === "daily_spend_limit_reached").length;
    const capRej = events.filter((e) => e.name === "interest_rejected" && e.props.reason === "daily_spend_cap").length;
    expect(caps, "limit events and cap rejections come in pairs").toBe(capRej);
  });
});

test.describe("analytics: attribution, order and time", () => {
  test("subject and account type follow the rules for every event", async () => {
    const RECIPIENT_SIDE = new Set(["interest_received", "interest_opened", "interest_dismissed", "interest_reciprocated", "interest_blocked", "interest_reported"]);
    const type = (id: string | null) => (!id ? null : id.startsWith("demo-") ? "demo" : id.startsWith("sample-") ? "sample" : "real");
    const problems: string[] = [];
    for (const e of events) {
      const actor = e.props.user_id ?? e.props.sender_id ?? e.props.recipient_id ?? e.props.blocker_id ?? e.props.reporter_id ?? null;
      if ((e.user_id ?? null) !== actor) problems.push(`${e.name} seq ${e.seq}: user_id ${e.user_id} but props say ${actor}`);
      const subject = RECIPIENT_SIDE.has(e.name) && e.props.recipient_id ? e.props.recipient_id : actor;
      if ((e.subject_id ?? null) !== subject) problems.push(`${e.name} seq ${e.seq}: subject_id ${e.subject_id}, expected ${subject}`);
      if ((e.account_type ?? null) !== type(subject)) problems.push(`${e.name} seq ${e.seq}: account_type ${e.account_type}, expected ${type(subject)}`);
    }
    expect(problems, problems.slice(0, 12).join("\n")).toEqual([]);
  });

  test("events carry the session of the person who acted; no session id is shared between two people", async () => {
    const registry = new Map<string, string>();
    if (existsSync(SESSIONS_FILE)) {
      for (const line of readFileSync(SESSIONS_FILE, "utf8").split("\n").filter(Boolean)) {
        const r = JSON.parse(line);
        if (r.session_id) registry.set(r.session_id, r.user_id);
      }
    }
    const people = (e: Row) => {
      // who acted: for a recipient-side event raised by the sender's request (interest_received) it is the sender
      if (e.name === "interest_received") return [e.props.sender_id];
      return [e.props.user_id, e.props.sender_id, e.props.recipient_id, e.props.reporter_id, e.props.blocker_id, e.props.user_a_id, e.props.user_b_id].filter(Boolean);
    };
    const mismatch: string[] = [];
    let verified = 0, unverifiable = 0;
    const owners = new Map<string, Set<string>>();
    for (const e of events.filter((x) => x.session_id)) {
      const owner = registry.get(String(e.session_id));
      const set = owners.get(String(e.session_id)) ?? new Set<string>();
      for (const p of people(e)) set.add(String(p));
      owners.set(String(e.session_id), set);
      if (!owner) { unverifiable += 1; continue; }
      verified += 1;
      if (!people(e).includes(owner)) mismatch.push(`${e.name} seq ${e.seq}: session belongs to ${owner} but event is about ${list(people(e), 3)}`);
    }
    expect(mismatch, mismatch.slice(0, 10).join("\n")).toEqual([]);
    expect(verified, "sessions that could be checked against the sign-in registry").toBeGreaterThan(50);
    if (unverifiable > 0) observe("analytics", `${unverifiable} event(s) carry a session id that this run's sign-in registry does not know (sessions created outside the journeys).`);
    // a session id seen with two different acting people
    const shared = [...owners].filter(([, set]) => [...set].filter((p) => !String(p).startsWith("demo-") && !String(p).startsWith("sample-")).length > 2);
    expect(shared.map(([s]) => s), "session ids used by more than two distinct people").toEqual([]);
  });

  test("events are in order and every timestamp is believable", async () => {
    const problems: string[] = [];
    let prev: Row | undefined;
    let backwards = 0, worst = 0;
    const now = Date.now();
    for (const e of events) {
      const created = new Date(e.created_at).getTime();
      const stamp = new Date(e.props.timestamp).getTime();
      if (prev) {
        const before = new Date(prev.created_at).getTime() - created;
        if (before > 0) { backwards += 1; worst = Math.max(worst, before); }
        // props.timestamp is taken when the event is written, so it must follow seq order
        const stampPrev = new Date(prev.props.timestamp).getTime();
        if (!Number.isNaN(stamp) && !Number.isNaN(stampPrev) && stamp < stampPrev - 50) problems.push(`seq ${e.seq} (${e.name}): props.timestamp is ${stampPrev - stamp} ms before seq ${prev.seq}`);
      }
      if (Number.isNaN(stamp)) problems.push(`seq ${e.seq} (${e.name}): no props.timestamp`);
      else if (Math.abs(stamp - created) > 5000) problems.push(`seq ${e.seq} (${e.name}): props.timestamp is ${Math.round((stamp - created) / 1000)} s from created_at`);
      if (created > now + 5000) problems.push(`seq ${e.seq} (${e.name}) is in the future`);
      prev = e;
    }
    expect(problems, problems.slice(0, 10).join("\n")).toEqual([]);
    // created_at is the database transaction's start time, so an event written inside a longer transaction
    // can carry an earlier created_at than an event with a lower seq. Order by seq, as the docs say.
    if (backwards > 0) observe("analytics", `created_at runs backwards against seq ${backwards} time(s) (worst ${worst} ms): created_at is the transaction start, not the moment the event was written. Anything that orders or windows events by created_at alone can misplace them by that much; seq and props.timestamp are in the right order.`);
    expect(worst, "created_at never runs backwards by more than a couple of seconds").toBeLessThan(2000);
  });

  test("analytics never hold an email, a password, a message or a photo", async () => {
    const text = JSON.stringify(events.map((e) => e.props));
    expect(text, "an email address").not.toMatch(/@example\.test|@[a-z0-9-]+\.(com|co\.uk|org)/i);
    expect(text, "a password").not.toContain("E2e-Passw0rd");
    expect(text, "message text from the journeys").not.toMatch(/Hello there|Hi back, this is a test/);
    expect(text, "photo data").not.toMatch(/data:image|\/photos\//);
    expect(text, "a session token").not.toMatch(/"token"/);
  });

  test("what a recipient could learn from their own events: no cost or balance of the sender", async () => {
    const leaks = events.filter((e) => ["interest_received", "interest_opened", "interest_dismissed"].includes(e.name) && /balance|"cost"|daily_spend/.test(JSON.stringify(e.props)));
    expect(leaks.map((e) => [e.name, e.seq])).toEqual([]);
  });
});

test.describe("autonomous demo profiles", () => {
  const isBot = (id: unknown) => typeof id === "string" && id.startsWith("demo-");
  const isReal = (id: unknown) => isTestRow(id) && !isSeed(id);

  test("every interest a bot sent is recorded once like anyone's, at the locked cost, with a spend that adds up", async () => {
    const spent = byInterest("tokens_spent"), sent = byInterest("interest_sent"), got = byInterest("interest_received");
    const problems: string[] = [];
    const fromBots = interests.filter((i) => isBot(i.sender_id) && isReal(i.recipient_id));
    for (const i of fromBots) {
      for (const [label, m] of [["tokens_spent", spent], ["interest_sent", sent], ["interest_received", got]] as const) {
        const n = m.get(String(i.id))?.length ?? 0;
        if (n !== 1) problems.push(`bot interest ${i.id}: ${n} ${label} events (expected 1)`);
      }
      const s1 = spent.get(String(i.id))?.[0];
      if (s1) {
        if (Number(s1.props.cost) !== COST[i.level as keyof typeof COST]) problems.push(`bot interest ${i.id}: spent ${s1.props.cost} for ${i.level}`);
        if (Number(s1.props.balance_before) - Number(s1.props.cost) !== Number(s1.props.balance_after)) problems.push(`bot interest ${i.id}: balance arithmetic`);
        if (Number(s1.props.daily_spend_after) > 10) problems.push(`bot interest ${i.id}: daily spend ${s1.props.daily_spend_after} is over the cap`);
      }
    }
    expect(fromBots.length, "the journeys made bots send interests").toBeGreaterThan(2);
    expect(problems, problems.slice(0, 12).join("\n")).toEqual([]);
  });

  test("bots stay inside their limits: real testers only, one opening per pair, at most three pending openings per tester", async () => {
    const toFictional = interests.filter((i) => isBot(i.sender_id) && !isReal(i.recipient_id));
    expect(toFictional.map((i) => [i.sender_id, i.recipient_id]), "a bot never acts on a demo or sample profile").toEqual([]);
    const opens = new Map<string, number>();
    for (const e of events.filter((x) => x.name === "interest_sent" && isBot(x.user_id) && x.props.reciprocal !== true)) {
      const k = `${e.user_id}>${e.props.profile_id}`;
      opens.set(k, (opens.get(k) ?? 0) + 1);
    }
    expect([...opens].filter(([, n]) => n > 1).map(([k, n]) => `${k} x${n}`), "one opening per pair, ever").toEqual([]);
    const replyIds = new Set(events.filter((e) => e.name === "tokens_spent" && e.props.reciprocal === true).map((e) => String(e.props.interest_id)));
    const pending = new Map<string, number>();
    for (const i of interests.filter((x) => isBot(x.sender_id) && isReal(x.recipient_id) && x.status === "pending" && !replyIds.has(String(x.id)))) pending.set(String(i.recipient_id), (pending.get(String(i.recipient_id)) ?? 0) + 1);
    expect([...pending].filter(([, n]) => n > 3).map(([k, n]) => `${k} x${n}`), "at most 3 pending openings from bots per tester").toEqual([]);
  });

  test("bots never write: no message in any match is from a fictional profile", async () => {
    const bad = await q(`select id, match_id from messages where sender_id like 'demo-%' or sender_id like 'sample-%'`);
    expect(bad).toEqual([]);
  });

  test("the owner's export sets apart what bots do, across the whole run", async ({ browser }) => {
    const botMatches = new Set((await q(`select id from matches where user_a_id like 'demo-%' or user_b_id like 'demo-%'`)).map((r) => String(r.id)));
    const exported = new Map((await exportedEvents(browser, 0)).map((r) => [r.id, r]));
    const wrong: string[] = [];
    for (const e of events.filter((x) => x.name !== "demo_seeded" && x.name !== "demo_reset")) {
      const row = exported.get(e.id);
      if (!row) continue; // outside the export's default window or limit
      if ((row.synthetic === "true") !== expectedSynthetic(e, botMatches)) wrong.push(`${e.name} seq ${e.seq}: synthetic=${row.synthetic}`);
    }
    expect(exported.size, "the export includes the run's events").toBeGreaterThan(100);
    expect(wrong, wrong.slice(0, 10).join("\n")).toEqual([]);
  });
});
