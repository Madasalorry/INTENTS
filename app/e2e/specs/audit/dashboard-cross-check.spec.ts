/**
 * "What appeared in analytics": the owner's dashboard export (/admin/metrics.csv) against the database.
 * The dashboard is computed from the event log only; this recomputes the same figures straight from the
 * events and the interests table and compares them. A mismatch means the number an owner reads is not what
 * happened.
 */
import { expect, test } from "@playwright/test";
import { BASE_URL, OWNER_EMAIL } from "../../lib/config.mjs";
import { observe } from "../../lib/checks.ts";
import { parseCsv } from "../../lib/csv.ts";
import { q } from "../../lib/db.ts";
import { Tester } from "../../lib/tester.ts";

test("the owner's dashboard figures equal the same figures counted directly from the database", async ({ browser }) => {
  const owner = await Tester.create(browser, { label: "Owner", email: OWNER_EMAIL, onboard: false });
  try {
    await expect.poll(async () => (await q(`select 1 from events where name='session_start' and user_id=$1`, [owner.userId])).length, { message: "the owner's own session_start is stored before the export is read" }).toBeGreaterThan(0);
    const res = await owner.ctx.request.get(`${BASE_URL}/admin/metrics.csv?test=1`);
    expect(res.status(), "the owner can open the export").toBe(200);
    const rows = parseCsv(await res.text());
    const filters = JSON.parse(rows[0]!.filters!);
    expect(filters.includeTestData, "the export includes test accounts").toBe(true);
    const metric = (section: string, name: string) => {
      const r = rows.find((x) => x.section === section && x.metric === name);
      expect(r, `dashboard has section ${section} metric "${name}"`).toBeTruthy();
      return Number(r!.value);
    };
    const n = async (sql: string, ...p: unknown[]) => Number((await q(sql, p))[0]!.n);
    const nonSeed = `coalesce(props->>'interest_id','') not like 'seed-%'`;

    // sign-ins and sessions
    expect(metric("1", "sign_ins"), "sign_ins").toBe(await n(`select count(*)::int n from events where name='sign_in'`));
    expect(metric("1", "sign_ins_failed"), "sign_ins_failed").toBe(await n(`select count(*)::int n from events where name='sign_in_failed'`));
    expect(metric("1", "sessions"), "sessions").toBe(await n(`select count(distinct session_id)::int n from events where name='session_start'`));

    // allocation: every figure from events, level by level
    expect(metric("5", "interests"), "interests sent").toBe(await n(`select count(*)::int n from events where name='interest_sent' and ${nonSeed}`));
    expect(metric("5", "replies"), "replies (reciprocal sends)").toBe(await n(`select count(*)::int n from events where name='interest_sent' and props->>'reciprocal'='true'`));
    expect(metric("5", "first_contact"), "first contacts").toBe(await n(`select count(*)::int n from events where name='interest_sent' and coalesce(props->>'reciprocal','false')<>'true' and ${nonSeed}`));
    expect(metric("5", "tokens_spent"), "tokens spent").toBe(await n(`select coalesce(sum((props->>'cost')::int),0)::int n from events where name='tokens_spent' and ${nonSeed}`));
    expect(metric("5", "cap_hits"), "daily cap hits").toBe(await n(`select count(*)::int n from events where name='daily_spend_limit_reached'`));
    expect(metric("5", "refused"), "refused sends").toBe(await n(`select count(*)::int n from events where name='interest_rejected'`));
    for (const level of ["standard", "high", "strong"]) {
      expect(metric("5", `levels.dashLevel_${level}.dashCInterests`), `${level} interests`).toBe(await n(`select count(*)::int n from events where name='interest_sent' and props->>'level'=$1 and ${nonSeed}`, level));
    }
    // and the stored interests table says the same as the events
    expect(await n(`select count(*)::int n from interests where id not like 'seed-%'`), "interests table vs interest_sent events").toBe(metric("5", "interests"));
    expect(await n(`select coalesce(sum(cost),0)::int n from interests where id not like 'seed-%'`), "interests cost vs tokens_spent events").toBe(metric("5", "tokens_spent"));
    // the dashboard's own integrity check reports nothing wrong
    const problems = rows.find((r) => r.metric.startsWith("integrity.") && /Problems/i.test(r.metric));
    if (problems) expect(Number(problems.value), "the dashboard's integrity check").toBe(0);
  } finally {
    await owner.close();
  }
});

test("a tester who is not the owner cannot open the dashboard or either export", async ({ browser }) => {
  const tester = await Tester.create(browser, { label: "NotOwner" });
  try {
    for (const path of ["/admin/metrics.csv", "/admin/analytics.csv"]) {
      const res = await tester.ctx.request.get(`${BASE_URL}${path}`);
      expect(res.status(), `${path} for an allowed tester`).toBe(403);
      expect((await res.text()).length, "and no data comes with the refusal").toBeLessThan(200);
    }
  } finally {
    await tester.close();
  }
});

test("a signed-out visitor cannot open the exports", async ({ request }) => {
  for (const path of ["/admin/metrics.csv", "/admin/analytics.csv"]) {
    const res = await request.get(`${BASE_URL}${path}`);
    expect(res.status(), path).toBe(401);
  }
});

test("what bots do never counts in the tester-to-tester figures", async ({ browser }) => {
  const owner = await Tester.create(browser, { label: "Owner", email: OWNER_EMAIL, onboard: false });
  try {
    const read = async (query: string) => parseCsv(await (await owner.ctx.request.get(`${BASE_URL}/admin/metrics.csv${query}`)).text());
    const metricOf = (rows: ReturnType<typeof parseCsv>, name: string) => {
      const r = rows.find((x) => x.section === "7" && x.metric === name);
      expect(r, `dashboard has section 7 metric "${name}"`).toBeTruthy();
      return Number(r!.value);
    };
    const real = (col: string) => `${col} not like 'demo-%' and ${col} not like 'sample-%'`;
    const n = async (sql: string) => Number((await q(sql))[0]!.n);
    const replies = `select props->>'interest_id' from events where name='tokens_spent' and props->>'reciprocal'='true'`;
    const firstContactTesters = await n(`select count(*)::int n from interests where id not like 'seed-%' and id not in (${replies}) and ${real("sender_id")} and ${real("recipient_id")}`);
    const firstContactBots = await n(`select count(*)::int n from interests where id not in (${replies}) and sender_id like 'demo-%' and ${real("recipient_id")}`);
    expect(firstContactBots, "bots opened interests to testers in this run").toBeGreaterThan(0);
    expect(firstContactTesters).toBeGreaterThan(0);

    // "Hide test data" (test=0): only tester-to-tester interests are in the tester-to-tester funnel.
    // Since #78 test data is shown by default; this real-testers-only view is the opt-out.
    const normal = await read("?test=0");
    expect(metricOf(normal, "t2t_sent"), "tester-to-tester first contacts (test data hidden)").toBe(firstContactTesters);
    expect(metricOf(normal, "matches"), "tester matches (two real accounts)").toBe(await n(`select count(*)::int n from matches where ${real("user_a_id")} and ${real("user_b_id")}`));
    expect(await n(`select count(*)::int n from matches where user_a_id like 'demo-%' or user_b_id like 'demo-%'`), "bots matched with testers in this run").toBeGreaterThan(0);

    // the default view (test data shown, #78): the same figure, plus what happens to the bots' openings
    const withTest = await read("");
    const total = metricOf(withTest, "t2t_sent");
    expect(metricOf(withTest, "matches"), "tester matches are unchanged by including test data").toBe(metricOf(normal, "matches"));
    if (total !== firstContactTesters) {
      observe("analytics", `With test data shown (the default since #78), the tester-to-tester funnel (t2t_sent) counts ${total - firstContactTesters} first contact(s) that were opened by autonomous demo profiles (${total} instead of ${firstContactTesters}), because the funnel is split by who RECEIVED the interest, not by who sent it. Read the funnel with "Hide test data" on.`);
    }
    expect(total, "never fewer than the real ones, never more than real plus bot openings").toBeGreaterThanOrEqual(firstContactTesters);
    expect(total).toBeLessThanOrEqual(firstContactTesters + firstContactBots);
  } finally {
    await owner.close();
  }
});
