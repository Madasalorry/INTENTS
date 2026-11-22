/**
 * INTENTS mechanics, checked against what the app really does (nothing is changed to make a test pass):
 *  - Discover orders by compatibility only; the amount a person has spent never moves anyone.
 *  - The Inbox adds the locked boost (+0 / +5 / +7) to compatibility, then newest first.
 *  - The recipient sees a badge only; never the cost, the balance or a score.
 *  - A recipient keeps full control: allocation guarantees no response, no match, no refund.
 */
import { expect, test } from "@playwright/test";
import { t } from "../../../src/lib/copy.ts";
import { BASE_URL } from "../../lib/config.mjs";
import { maxSeq, q } from "../../lib/db.ts";
import { account, Events } from "../../lib/events.ts";
import { describeOrder, expectedDiscover, orderMatches, score } from "../../lib/oracle.ts";
import { BADGE, BOOST } from "../../lib/rules.ts";
import { Tester, type Level } from "../../lib/tester.ts";

// The three cost labels on the level buttons and the balance line, as the app words them now (copy.ts), so a
// wording change cannot silently turn these checks into no-ops.
const COST_LABELS = [t("costStandard"), t("costHigh"), t("costStrong")];
const balanceLine = new RegExp(`\\d+\\s+${t("tokensToday", { n: 0 }).replace(/^\s*0\s*/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "g");
const withoutOwnCosts = (text: string) => COST_LABELS.reduce((out, label) => out.split(label).join(""), text).replace(balanceLine, "");

const SCREEN_FORBIDDEN = /compatib|score|%|\bcost(s|ed)?\b|\bbalance\b|spent/i;

test("Discover order is compatibility only: spending more never changes who is shown or where", async ({ browser }) => {
  // three identical people; they will spend 0, 1 and 5 tokens before their lists are compared
  const people = [await Tester.create(browser, { label: "Same" }), await Tester.create(browser, { label: "Same" }), await Tester.create(browser, { label: "Same" })];
  const [none, light, heavy] = people as [Tester, Tester, Tester];
  try {
    const api = (who: Tester, to: string, level: Level) => who.ctx.request.post(`${BASE_URL}/api/v1/interests`, { data: { recipient_id: to, level } });
    // each spends on a different, private recipient (demo-21..23), so those three are removed from their own lists
    expect((await api(light, "demo-21", "standard")).status()).toBe(201);
    expect((await api(heavy, "demo-22", "strong")).status()).toBe(201);
    expect((await api(heavy, "demo-23", "strong")).status(), "5 + 5 = the whole day").toBe(201);
    expect(await account(heavy.userId)).toMatchObject({ balance: 0, daily_spend: 10 });
    expect(await account(none.userId)).toMatchObject({ balance: 10, daily_spend: 0 });

    const lists: Record<string, string[]> = {};
    for (const [label, who] of [["none", none], ["light", light], ["heavy", heavy]] as const) {
      await who.tab("discover", { fresh: true });
      const empty = await who.page.getByText(t("discoverEmpty")).isVisible();
      lists[label] = empty ? [] : await who.discoverNames();
      const exp = (await expectedDiscover(who.userId)).list;
      expect(orderMatches(lists[label]!, exp), `${label}: matches the compatibility-only oracle, which does not look at tokens\n${describeOrder(lists[label]!, exp)}`).toBe(true);
    }
    // same profile, same filters: the same people in the same order, apart from whoever they each spent on and each other
    const common = (names: string[]) => names.filter((n) => !people.some((p) => p.name === n));
    const reference = common(lists.none!);
    expect(reference.length, "the scenario has a real list to compare").toBeGreaterThan(2);
    const hidden = new Set(
      (await q(`select display_name from profiles where user_id = any($1)`, [["demo-21", "demo-22", "demo-23"]])).map((r) => r.display_name as string),
    );
    for (const label of ["light", "heavy"]) {
      expect(common(lists[label]!).filter((n) => !hidden.has(n)), `${label}: order of everyone else is unchanged by spending`).toEqual(reference.filter((n) => !hidden.has(n)));
    }
  } finally {
    await Promise.all(people.map((p) => p.close()));
  }
});

test("Inbox order is compatibility plus the locked boost, then newest; badges match levels; recipients see no cost, balance or score", async ({ browser }) => {
  const r = await Tester.create(browser, { label: "InbR", age: 30 });
  // ages chosen so compatibility differs by more than 7 in some pairs and less than 5 in others (viewer 25-40, mid 32.5)
  const specs: { label: string; age: number; level: Level }[] = [
    { label: "StdBest", age: 33, level: "standard" }, // compat age 28
    { label: "StrongFar", age: 25, level: "strong" }, // compat age 0: +7 cannot rescue it
    { label: "HighMid", age: 36, level: "high" }, // age 16: +5 cannot rescue it
    { label: "StrongNear", age: 34, level: "strong" }, // age 24 + 7 = 31 > 28: the boost does decide this one
    { label: "StdNear", age: 34, level: "standard" }, // age 24 + 0
  ];
  const senders: { who: Tester; level: Level; age: number }[] = [];
  for (const s of specs) senders.push({ who: await Tester.create(browser, { label: s.label, age: s.age }), level: s.level, age: s.age });
  try {
    for (const s of senders) {
      expect(await s.who.openInDiscover(r.name), `${s.who.name} sees the recipient`).toBe(true);
      await s.who.choose(s.level);
      await s.who.settle();
    }
    // expected: score(viewer=r, other=sender) + boost, then newest first
    const rProfile = (await q(`select * from profiles where user_id=$1`, [r.userId]))[0]!;
    const expected = [];
    for (const [i, s] of senders.entries()) {
      const p = (await q(`select * from profiles where user_id=$1`, [s.who.userId]))[0]!;
      expected.push({ name: s.who.name, key: score(rProfile, p, 0) + BOOST[s.level], sent: i, level: s.level });
    }
    expected.sort((a, b) => b.key - a.key || b.sent - a.sent);
    const names = (await r.inboxNames()).filter((n) => senders.some((s) => s.who.name === n));
    expect(names, "Inbox order = compatibility + boost, then newest").toEqual(expected.map((e) => e.name));
    // the scenario really exercises both the boost deciding an order and compatibility beating a boost
    const strongNear = expected.findIndex((e) => e.name.startsWith("StrongNear")), stdBest = expected.findIndex((e) => e.name.startsWith("StdBest"));
    const strongFar = expected.findIndex((e) => e.name.startsWith("StrongFar"));
    expect(strongNear, "a nearer Strong beats a better Standard").toBeLessThan(stdBest);
    expect(stdBest, "a Standard with much better compatibility beats a Strong").toBeLessThan(strongFar);

    // badges: each card shows its level's badge word and nothing about cost, balance or score
    for (const s of senders) {
      const card = r.inboxCard(s.who.name);
      await expect(card.locator("p").filter({ hasText: new RegExp(`^${BADGE[s.level]}$`) })).toBeVisible();
      // the card's own three reply buttons carry their costs: those are the recipient's, not the sender's
      const text = withoutOwnCosts(await card.innerText());
      expect(text, "no cost, balance or score on the sender's card").not.toMatch(SCREEN_FORBIDDEN);
    }
    // the Inbox response itself carries no cost, level or score
    const call = r.callsTo("listInbox").at(-1)!;
    expect(JSON.stringify(call.result)).not.toMatch(/"cost"|balance|compat|score/i);
    for (const item of call.result.items) expect(Object.keys(item).sort(), "badge and level (ring tint only), no cost").toEqual(["badge", "interest_id", "level", "sender"]);

    // the sender's profile as the recipient sees it also carries only the badge
    const top = expected[0]!;
    await r.openFromInbox(top.name);
    await expect(r.page.getByText(BADGE[top.level], { exact: true }).first()).toBeVisible();
    const person = r.callsTo("getPerson").at(-1)!.result;
    expect(JSON.stringify(person)).not.toMatch(/"cost"|balance|compat|score/i);
    expect(person.badge).toBe(BADGE[top.level]);

    // the same screens never show a score to the recipient or a cost of someone else's choice
    for (const tab of ["discover", "you", "chat"] as const) {
      await r.tab(tab, { fresh: true });
      const body = await r.page.locator("body").innerText();
      expect(withoutOwnCosts(body), `${tab}: no score`).not.toMatch(/compatib|score|%/i);
    }
  } finally {
    await Promise.all([r, ...senders.map((s) => s.who)].map((x) => x.close()));
  }
});

test("a recipient keeps full control: a Strong interest guarantees no response, no match, no refund and no notice", async ({ browser }) => {
  const sender = await Tester.create(browser, { label: "CtlS" });
  const recip = await Tester.create(browser, { label: "CtlR" });
  try {
    expect(await sender.openInDiscover(recip.name)).toBe(true);
    await sender.choose("strong");
    await sender.settle();
    // days of silence are simulated by waiting on nothing: the recipient simply never acts. Nothing happens by itself.
    await recip.inboxNames();
    await sender.tab("chat", { fresh: true });
    await expect(sender.page.getByText(t("chatEmpty"))).toBeVisible();
    expect((await q(`select status from interests where sender_id=$1`, [sender.userId]))[0]!.status).toBe("pending");
    expect(await q(`select 1 from matches where user_a_id=$1 or user_b_id=$1`, [sender.userId])).toHaveLength(0);
    expect(await account(sender.userId)).toMatchObject({ balance: 5, daily_spend: 5 });

    // the recipient says no to the strongest signal: allowed, quiet, final
    const seq = await maxSeq();
    await recip.tab("inbox", { fresh: true });
    await recip.inboxCard(sender.name).getByRole("button", { name: t("notForMe") }).click();
    await expect.poll(async () => (await q(`select status from interests where sender_id=$1`, [sender.userId]))[0]!.status).toBe("dismissed");
    expect(await account(sender.userId), "no refund for a dismissed Strong").toMatchObject({ balance: 5, daily_spend: 5 });
    expect(await account(recip.userId), "the recipient pays nothing and gains nothing").toMatchObject({ balance: 10, daily_spend: 0 });
    const ev = await Events.since(seq, [sender.userId, recip.userId]);
    expect(ev.count("tokens_refunded")).toBe(0);
    expect(ev.count("match_created")).toBe(0);
    // the sender is not told: nothing in their screens or responses
    await sender.page.reload({ waitUntil: "networkidle" });
    for (const tab of ["inbox", "chat", "you", "discover"] as const) {
      await sender.tab(tab, { fresh: true });
      expect(await sender.page.locator("body").innerText(), `${tab}: no sign of the dismissal`).not.toMatch(/dismiss|declin|rejected/i);
    }
    expect(JSON.stringify(sender.calls.map((c) => c.result ?? "")), "no response to the sender mentions it").not.toMatch(/dismiss/i);
  } finally {
    await Promise.all([sender.close(), recip.close()]);
  }
});

test("stronger INTENTS can affect notification immediacy", async () => {
  test.skip(true, "Not applicable: the application has no notification mechanism (no push, email or in-app alert is sent when an interest arrives; the only mail is account verification and password reset). Nothing to test until one is built.");
});
