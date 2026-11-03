import { expect, test } from "@playwright/test";
import { t } from "../../../src/lib/copy.ts";
import { BASE_URL } from "../../lib/config.mjs";
import { observe } from "../../lib/checks.ts";
import { maxSeq, q } from "../../lib/db.ts";
import { account, Events } from "../../lib/events.ts";
import { COST } from "../../lib/rules.ts";
import { Tester } from "../../lib/tester.ts";

const URL_ = `${BASE_URL}/api/v1/interests`;
// Seeded demo profiles are valid recipients for the REST endpoint and cost nobody anything on their side.
const demo = (n: number) => `demo-${n}`;

test("REST interests: signed-out is 401 and nothing is stored", async ({ request }) => {
  const before = Number((await q(`select count(*)::int n from interests`))[0]!.n);
  const res = await request.post(URL_, { data: { recipient_id: demo(1), level: "standard" } });
  expect(res.status()).toBe(401);
  expect(await res.json()).toEqual({ error: "unauthorized" });
  expect(Number((await q(`select count(*)::int n from interests`))[0]!.n)).toBe(before);
});

test("REST interests: validation refuses bad bodies and a client-chosen sender, and spends nothing", async ({ browser }) => {
  const u = await Tester.create(browser, { label: "Api" });
  try {
    const bad: [string, unknown][] = [
      ["unknown level", { recipient_id: demo(1), level: "mega" }],
      ["numeric level", { recipient_id: demo(1), level: 3 }],
      ["missing recipient", { level: "standard" }],
      ["empty recipient", { recipient_id: "", level: "standard" }],
      ["a sender id supplied by the client", { recipient_id: demo(1), level: "standard", senderId: "someone-else" }],
      ["an extra field", { recipient_id: demo(1), level: "standard", cost: 0 }],
    ];
    const seq = await maxSeq();
    for (const [label, data] of bad) {
      const res = await u.ctx.request.post(URL_, { data });
      expect(res.status(), label).toBe(400);
      expect(await res.json(), label).toEqual({ error: "invalid_body" });
    }
    const notJson = await u.ctx.request.post(URL_, { data: "not json", headers: { "content-type": "application/json" } });
    expect(notJson.status()).toBe(400);
    expect(await account(u.userId)).toMatchObject({ balance: 10, daily_spend: 0 });
    expect((await Events.since(seq, [u.userId])).count("tokens_spent")).toBe(0);

    const self = await u.ctx.request.post(URL_, { data: { recipient_id: u.userId, level: "standard" } });
    expect([self.status(), await self.json()]).toEqual([400, { error: "cannot_interest_self" }]);
    const ghost = await u.ctx.request.post(URL_, { data: { recipient_id: "no-such-person", level: "standard" } });
    expect([ghost.status(), await ghost.json()]).toEqual([400, { error: "invalid_recipient" }]);
    expect(await account(u.userId)).toMatchObject({ balance: 10, daily_spend: 0 });
    expect(await q(`select 1 from interests where sender_id=$1`, [u.userId])).toHaveLength(0);
  } finally {
    await u.close();
  }
});

test("REST interests: each level answers with its locked cost and the running balance; the cap and repeats are refused", async ({ browser }) => {
  const u = await Tester.create(browser, { label: "ApiCost" });
  try {
    const seq = await maxSeq();
    let balance = 10;
    let spent = 0;
    const ids: string[] = [];
    for (const [i, level] of (["standard", "high", "strong"] as const).entries()) {
      const res = await u.ctx.request.post(URL_, { data: { recipient_id: demo(i + 1), level } });
      expect(res.status(), level).toBe(201);
      const body = await res.json();
      balance -= COST[level];
      spent += COST[level];
      expect(body, level).toMatchObject({ recipient_id: demo(i + 1), level, cost: COST[level], balance_after: balance, daily_spend_after: spent });
      expect(Object.keys(body).sort(), "the response carries no compatibility score").toEqual(["balance_after", "cost", "daily_spend_after", "expires_at", "interest_id", "level", "recipient_id"]);
      expect(Math.abs(new Date(body.expires_at).getTime() - Date.now() - 7 * 86_400_000), "expires in 7 days").toBeLessThan(60_000);
      ids.push(body.interest_id);
    }
    expect([balance, spent]).toEqual([1, 9]);

    // repeat to the same person: 409, nothing spent
    const dup = await u.ctx.request.post(URL_, { data: { recipient_id: demo(1), level: "standard" } });
    expect([dup.status(), await dup.json()]).toEqual([409, { error: "active_interest_exists" }]);
    // 5 more with 1 left: over the cap (9 + 5 > 10)
    const cap = await u.ctx.request.post(URL_, { data: { recipient_id: demo(4), level: "strong" } });
    expect([cap.status(), await cap.json()]).toEqual([429, { error: "daily_spend_cap" }]);
    expect(await account(u.userId)).toMatchObject({ balance: 1, daily_spend: 9 });

    const ev = await Events.since(seq, [u.userId]);
    expect(ev.count("tokens_spent"), "one spend per accepted send").toBe(3);
    expect(ev.count("interest_sent")).toBe(3);
    expect(ev.count("interest_rejected"), "one rejection per refused send").toBe(2);
    expect(ev.named("interest_rejected").map((e) => e.props.reason).sort()).toEqual(["active_interest_exists", "daily_spend_cap"]);
    expect(ev.count("daily_spend_limit_reached")).toBe(1);
    for (const id of ids) expect(ev.named("tokens_spent", (e) => e.props.interest_id === id)).toHaveLength(1);
    // The REST path has no session and no list position: see what analytics says about it.
    const sent = ev.named("interest_sent");
    if (sent.every((e) => e.session_id == null)) {
      observe("analytics", "Interests sent through /api/v1/interests carry no session_id, list or position, and are not preceded by interest_choice_opened. They cannot be attributed to a session or a funnel step.");
    }
  } finally {
    await u.close();
  }
});

test("REST interests: pair states refuse a send without revealing why a dismissal happened", async ({ browser }) => {
  const a = await Tester.create(browser, { label: "PairA" });
  const b = await Tester.create(browser, { label: "PairB" });
  try {
    const post = (who: Tester, to: Tester, level = "standard") => who.ctx.request.post(URL_, { data: { recipient_id: to.userId, level } });
    expect((await post(a, b)).status()).toBe(201);
    // B has an interest from A: a direct send back is refused (reply through Inbox instead)
    const back = await post(b, a);
    expect([back.status(), await back.json()]).toEqual([409, { error: "incoming_interest_exists" }]);
    expect(await account(b.userId)).toMatchObject({ balance: 10, daily_spend: 0 });

    // B answers through the Inbox: a match
    await b.tab("inbox", { fresh: true });
    await b.openFromInbox(a.name);
    await b.choose("standard");
    const matched = await post(a, b);
    expect([matched.status(), await matched.json()]).toEqual([409, { error: "already_matched" }]);

    // unmatch, then no new interest, ever
    await b.tab("chat", { fresh: true });
    const unmatch = b.page.getByRole("button", { name: t("unmatch") });
    await b.hydrated(unmatch);
    await unmatch.click();
    await b.page.getByRole("alertdialog").getByRole("button", { name: t("unmatch"), exact: true }).click();
    await expect.poll(async () => (await q(`select active from matches where user_a_id=$1 or user_b_id=$1`, [a.userId]))[0]?.active).toBe(false);
    const gone = await post(a, b);
    expect([gone.status(), await gone.json()]).toEqual([409, { error: "unmatched_pair" }]);
    expect(await q(`select 1 from matches where (user_a_id=$1 and user_b_id=$2) or (user_a_id=$2 and user_b_id=$1)`, [a.userId, b.userId])).toHaveLength(1);
  } finally {
    await Promise.all([a.close(), b.close()]);
  }
});
