/**
 * "What appeared in analytics": the owner's dashboard export (/admin/metrics.csv) against the database.
 * The dashboard is computed from the event log only; this recomputes the same figures straight from the
 * events and the interests table and compares them. A mismatch means the number an owner reads is not what
 * happened.
 */
import { expect, test } from "@playwright/test";
import { BASE_URL, OWNER_EMAIL } from "../../lib/config.mjs";
import { q } from "../../lib/db.ts";
import { Tester } from "../../lib/tester.ts";

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i += 1; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length === head!.length).map((r) => Object.fromEntries(head!.map((h, i) => [h, r[i]!])));
}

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
