/**
 * Autonomous demo profiles (docs/demo/AUTOPILOT.md) through the whole stack: a real browser, the real server and
 * database, and the owner's real export. A bot is held to every normal rule, and nothing it does may count as a
 * real tester's behaviour. One demo profile is given exactly the behaviour a journey needs (all others are
 * switched off for the duration and restored afterwards); the daily sweep is the trigger.
 */
import { expect, test } from "@playwright/test";
import { t } from "../../../src/lib/copy.ts";
import { refundNote } from "../../../src/lib/intents-notices.ts";
import { BASE_URL } from "../../lib/config.mjs";
import { botPerformedRecipientEvent, exportedEvents, expectedSynthetic, pickBot, resetBot, restoreBots, setBot, silenceBots, tick } from "../../lib/autopilot.ts";
import { observe, verifySend } from "../../lib/checks.ts";
import { maxSeq, q } from "../../lib/db.ts";
import { account, Events, interestRow } from "../../lib/events.ts";
import { ANY_BADGE, BADGE, COST, DAILY_SPEND_CAP, TIER } from "../../lib/rules.ts";
import { Tester } from "../../lib/tester.ts";

let saved: Awaited<ReturnType<typeof silenceBots>> = [];
test.beforeAll(async () => {
  saved = await silenceBots();
});
test.afterAll(async () => {
  await restoreBots(saved);
});

/** The events about a tester and a bot since `seq`, as stored, with the owner's export row for each. */
async function checkSetApart(browser: Parameters<typeof exportedEvents>[0], seq: number, ids: string[]) {
  const stored = (await Events.since(seq, ids)).rows;
  const exported = new Map((await exportedEvents(browser, seq)).map((r) => [r.id, r]));
  const botMatches = new Set((await q(`select id from matches where user_a_id like 'demo-%' or user_b_id like 'demo-%'`)).map((r) => String(r.id)));
  const wrong: string[] = [];
  for (const e of stored) {
    const row = exported.get(e.id);
    if (!row) { wrong.push(`${e.name} seq ${e.seq}: missing from the owner's export`); continue; }
    const want = expectedSynthetic(e, botMatches);
    if ((row.synthetic === "true") !== want) wrong.push(`${e.name} seq ${e.seq}: export says synthetic=${row.synthetic}, expected ${want} (user ${e.user_id}, subject ${e.subject_id})`);
  }
  expect(wrong, `test data is set apart in the owner's export:\n${wrong.join("\n")}`).toEqual([]);
  // What a bot does on the receiving side is recorded with the SENDER (the real tester) as user_id; only subject_id and account_type say it is the bot.
  const asTester = stored.filter((e) => botPerformedRecipientEvent(e) && !["interest_received", "interest_opened"].includes(e.name));
  if (asTester.length > 0) {
    const ex = asTester[0]!;
    expect(ex.account_type, "but the event's account type is the bot's").toBe("demo");
    observe("analytics", `Receiving-side events performed by an autonomous profile (${[...new Set(asTester.map((e) => e.name))].join(", ")}) have user_id = the real tester who sent the interest and synthetic = false in the owner's export; only subject_id and account_type (demo) say it was the bot. Anything that counts by user_id or by the synthetic column alone attributes the bot's reply or dismissal to the tester.`);
  }
  return stored;
}

const botSpend = async (botId: string, interestId: string) => (await q(`select * from events where name='tokens_spent' and props->>'interest_id'=$1 and user_id=$2`, [interestId, botId]));

test("a bot opens to a real tester: real cost, once, in the Inbox as a badge, and set apart as test data", async ({ browser }) => {
  const tester = await Tester.create(browser, { label: "BotOpen" });
  try {
    const bot = await pickBot(tester.userId);
    await setBot(bot.id, { levels: { standard: 0, high: 0, strong: 1 } });
    await resetBot(bot.id);
    const seq = await maxSeq();
    const did = await tick();
    expect(did.opened, "the sweep opened at least this tester's interest").toBeGreaterThanOrEqual(1);

    // stored: a normal interest, at the locked cost
    const rows = await q(`select * from interests where sender_id=$1 and recipient_id=$2`, [bot.id, tester.userId]);
    expect(rows, "exactly one interest from the bot").toHaveLength(1);
    const row = rows[0]!;
    expect([row.level, Number(row.cost), row.status]).toEqual(["strong", COST.strong, "pending"]);
    expect(Math.abs(new Date(row.expires_at).getTime() - new Date(row.created_at).getTime() - 7 * 86_400_000)).toBeLessThan(60_000);
    expect(await account(tester.userId), "the tester paid nothing").toMatchObject({ balance: 10, daily_spend: 0 });

    // the bot paid for it like anyone: the spend event agrees with the row and the bot's own balance chain
    const spent = await botSpend(bot.id, row.id);
    expect(spent, "one tokens_spent for the bot's interest").toHaveLength(1);
    expect(spent[0]!.props).toMatchObject({ cost: 5, level: 5, profile_id: tester.userId });
    expect(Number(spent[0]!.props.balance_before) - 5).toBe(Number(spent[0]!.props.balance_after));
    expect(Number(spent[0]!.props.daily_spend_after)).toBe(Number(spent[0]!.props.daily_spend_before) + 5);
    expect(Number(spent[0]!.props.daily_spend_after), "within the daily cap").toBeLessThanOrEqual(DAILY_SPEND_CAP);

    // what the tester sees: a badge, no cost or balance
    await tester.page.reload({ waitUntil: "networkidle" });
    tester.active = "discover";
    const names = await tester.inboxNames();
    expect(names).toContain(bot.name);
    const card = tester.inboxCard(bot.name);
    await expect(card.locator("p").filter({ hasText: new RegExp(`^${BADGE.strong}$`) })).toBeVisible();
    expect(JSON.stringify(tester.callsTo("listInbox").at(-1)!.result)).not.toMatch(/"cost"|balance/);
    expect(await tester.headerBalance(), "the tester's own balance is untouched").toBe(10);

    // a repeat, and two at once, change nothing: deterministic and never doubled
    await tick();
    await Promise.all([tick(), tick()]);
    expect(await q(`select 1 from interests where sender_id=$1 and recipient_id=$2`, [bot.id, tester.userId])).toHaveLength(1);
    expect((await botSpend(bot.id, row.id)).length, "still one spend").toBe(1);

    // analytics: one of each event, and all of it set apart as test data in the owner's export
    const events = await checkSetApart(browser, seq, [tester.userId, bot.id]);
    const all = new Events(events);
    const mine = (e: any) => e.props?.interest_id === row.id;
    all.one("interest_sent", mine);
    const got = all.one("interest_received", mine);
    expect([got.subject_id, got.props.badge_shown, got.props.sender_id]).toEqual([tester.userId, BADGE.strong, bot.id]);
    expect(all.one("inbox_displayed", (e) => e.user_id === tester.userId).props.items.some((i: any) => i.interest_id === row.id && i.badge === BADGE.strong)).toBe(true);
    const sent = all.one("interest_sent", mine);
    expect(sent.account_type, "the bot's own events are the fictional profile's").toBe("demo");
    expect(all.named("interest_choice_opened", (e) => e.user_id === bot.id), "a bot never 'opens a choice sheet'").toHaveLength(0);
    if (sent.session_id == null) observe("analytics", "Events written by an autonomous profile carry no session_id (there is no session). Session-based counts cannot include them, which is correct, but a query that groups by session will show them as 'no session'.");
  } finally {
    await tester.close();
  }
});

test("a tester opens to a bot that answers with interest back: a real match, a silent chat, and a match that is not a tester match", async ({ browser }) => {
  const tester = await Tester.create(browser, { label: "BotMatch" });
  try {
    const bot = await pickBot(tester.userId);
    await setBot(bot.id, { initiate: 0, reply: { match: 1, dismiss: 0 }, levels: { standard: 1, high: 0, strong: 0 } });
    await resetBot(bot.id);
    const seq = await maxSeq();

    // the tester's own send is an ordinary one: full five-way check (the recipient is a fictional profile)
    expect(await tester.openInDiscover(bot.name)).toBe(true);
    const pos = await tester.position();
    const tapped = Date.now();
    const call = await tester.choose("high");
    await expect.poll(() => tester.headerBalance()).toBe(7);
    const { interestId } = await verifySend({
      sender: tester, recipient: { userId: bot.id, name: bot.name } as Tester, level: "high", call,
      uiBefore: 10, uiAfter: 7, dailySpendBefore: 0, seqBefore: seq, tappedAt: tapped, list: "discover", position: pos.index, recipientType: "demo",
    });
    expect((await interestRow(interestId))!.status).toBe("pending");

    // the bot accepts on the next sweep via acceptInterest (Free_RSVP: free, no reply interest)
    const did = await tick();
    expect(did.matched).toBeGreaterThanOrEqual(1);
    const match = (await q(`select * from matches where user_a_id=$1 and user_b_id=$2`, [tester.userId, bot.id]))[0]!;
    expect(match, "a match exists, tester first").toBeTruthy();
    // Both levels mirror the sender's (tester's) level — Free_RSVP rule
    expect([match.level_a, match.level_b, match.active]).toEqual(["high", "high", true]);
    // No reply interest: acceptInterest does not create one
    expect((await q(`select 1 from interests where sender_id=$1 and recipient_id=$2`, [bot.id, tester.userId])).length).toBe(0);
    expect((await interestRow(interestId))!.status).toBe("matched");
    expect(await account(tester.userId), "the tester paid only for their own interest; no refund, nothing taken").toMatchObject({ balance: 7, daily_spend: 3 });

    // bot accepted via interest_reciprocated event with free_rsvp flag; no tokens_spent for the bot
    const recipEvt = (await q(`select * from events where name='interest_reciprocated' and props->>'original_interest_id'=$1`, [interestId]))[0]!;
    expect(recipEvt.props.reciprocal_cost, "free accept has zero cost").toBe(0);
    expect(recipEvt.props.free_rsvp, "free_rsvp flag set").toBe(true);
    expect(await botSpend(bot.id, interestId), "bot never spends tokens on a free accept").toHaveLength(0);
    await tick(); await tick();
    expect(await q(`select 1 from matches where user_a_id=$1 or user_b_id=$1`, [tester.userId])).toHaveLength(1);

    // what the tester sees: the match, only their own level (never the bot's), an empty conversation that stays empty
    await tester.tab("chat", { fresh: true });
    await expect(tester.page.getByText(bot.name, { exact: true })).toBeVisible();
    await expect(tester.page.getByText(`You · ${TIER.high}`)).toBeVisible();
    await expect(tester.page.getByText(ANY_BADGE), "the bot's level is not shown").toHaveCount(0);
    expect((await q(`select 1 from messages where match_id=$1`, [match.id])).length, "a bot never writes").toBe(0);
    const box = tester.page.getByPlaceholder(t("messagePlaceholder"));
    await box.fill("Hello bot");
    await tester.page.getByRole("button", { name: t("sayHello") }).click();
    await expect(tester.page.getByText("Hello bot", { exact: true })).toBeVisible();
    await tester.settle();
    await tick();
    expect((await q(`select sender_id from messages where match_id=$1`, [match.id])).map((r) => r.sender_id), "only the tester's message exists").toEqual([tester.userId]);

    // analytics
    const events = await checkSetApart(browser, seq, [tester.userId, bot.id]);
    const all = new Events(events);
    expect(all.count("match_created")).toBe(1);
    const created = all.one("match_created");
    // Free_RSVP: both match levels mirror the sender's (tester's) level
    expect(created.props).toMatchObject({ user_a_id: tester.userId, user_b_id: bot.id, level_a: "high", level_b: "high" });
    const back = all.one("interest_reciprocated");
    expect([back.subject_id, back.account_type]).toEqual([bot.id, "demo"]);
    expect(all.count("tokens_refunded")).toBe(0);
  } finally {
    await tester.close();
  }
});

test("a bot that dismisses: the pair is hidden both ways, there is no refund, and the tester is not told", async ({ browser }) => {
  const tester = await Tester.create(browser, { label: "BotNo" });
  try {
    const bot = await pickBot(tester.userId);
    await setBot(bot.id, { initiate: 0, reply: { match: 0, dismiss: 1 } });
    await resetBot(bot.id);
    const seq = await maxSeq();
    expect(await tester.openInDiscover(bot.name)).toBe(true);
    const call = await tester.choose("standard");
    const interestId = call.result.interest_id as string;
    await expect.poll(() => tester.headerBalance()).toBe(9);

    expect((await tick()).dismissed).toBeGreaterThanOrEqual(1);
    expect((await interestRow(interestId))!.status).toBe("dismissed");
    expect(await account(tester.userId), "no refund on a dismissal").toMatchObject({ balance: 9, daily_spend: 1 });
    expect(await q(`select 1 from matches where user_a_id=$1 or user_b_id=$1`, [tester.userId])).toHaveLength(0);

    // nothing tells the tester; the bot is gone from Discover; a send between them is refused without saying why
    await tester.page.reload({ waitUntil: "networkidle" });
    tester.active = "discover";
    for (const tab of ["inbox", "chat", "you"] as const) {
      await tester.tab(tab, { fresh: true });
      const text = await tester.page.locator("body").innerText();
      const hit = text.match(/.{0,60}(dismiss|declin|rejected).{0,60}/is)?.[0];
      expect(hit && JSON.stringify(hit), `${tab}: no sign of the dismissal`).toBeUndefined();
    }
    expect(await tester.discoverNames()).not.toContain(bot.name);
    const again = await tester.ctx.request.post(`${BASE_URL}/api/v1/interests`, { data: { recipient_id: bot.id, level: "standard" } });
    expect([again.status(), await again.json()]).toEqual([409, { error: "pair_unavailable" }]);

    const events = await checkSetApart(browser, seq, [tester.userId, bot.id]);
    const d = new Events(events).one("interest_dismissed");
    expect([d.props.recipient_id, d.props.interest_id, d.subject_id, d.account_type]).toEqual([bot.id, interestId, bot.id, "demo"]);
    expect(new Events(events).count("tokens_refunded")).toBe(0);
  } finally {
    await tester.close();
  }
});

test("a bot that never answers: the interest waits, then expires and the tester is refunded once", async ({ browser }) => {
  const tester = await Tester.create(browser, { label: "BotGhost" });
  try {
    const bot = await pickBot(tester.userId);
    await setBot(bot.id, { initiate: 0, reply: { match: 0, dismiss: 0 } });
    await resetBot(bot.id);
    expect(await tester.openInDiscover(bot.name)).toBe(true);
    const call = await tester.choose("strong");
    const interestId = call.result.interest_id as string;
    await expect.poll(() => tester.headerBalance()).toBe(5);

    await tick(); await tick();
    expect((await interestRow(interestId))!.status, "silence: still pending").toBe("pending");

    await q(`update interests set expires_at = now() - interval '1 minute', created_at = now() - interval '7 days 1 minute' where id=$1`, [interestId]);
    const seq = await maxSeq();
    await tick();
    expect((await interestRow(interestId))!.status).toBe("expired");
    expect(await account(tester.userId), "refund of 5 once; daily spend unchanged").toMatchObject({ balance: 10, daily_spend: 5 });
    await tick(); await tick();
    expect(await account(tester.userId)).toMatchObject({ balance: 10, daily_spend: 5 });
    const events = await checkSetApart(browser, seq, [tester.userId, bot.id]);
    const all = new Events(events);
    expect(all.one("tokens_refunded").props).toMatchObject({ user_id: tester.userId, amount_refunded: 5, reason: "expired", interest_id: interestId });
    expect(all.count("interest_expired")).toBe(1);
    await tester.page.reload({ waitUntil: "networkidle" });
    // The notice shows on the Inbox tab only (PR 148): not on the tab the app opens on.
    await expect(tester.page.getByText(refundNote(bot.name, 5))).toBeHidden();
    await tester.tab("inbox");
    await expect(tester.page.getByText(refundNote(bot.name, 5))).toBeVisible();
  } finally {
    await tester.close();
  }
});

test("a bot's own interest expires and refunds the bot once; it never opens to the same tester again", async ({ browser }) => {
  const tester = await Tester.create(browser, { label: "BotExpire" });
  try {
    const bot = await pickBot(tester.userId);
    await setBot(bot.id, { levels: { standard: 0, high: 1, strong: 0 } });
    await resetBot(bot.id);
    await tick();
    const first = (await q(`select * from interests where sender_id=$1 and recipient_id=$2`, [bot.id, tester.userId]))[0]!;
    expect(first.level).toBe("high");
    const before = await account(bot.id);

    await q(`update interests set expires_at = now() - interval '1 minute', created_at = now() - interval '7 days 1 minute' where id=$1`, [first.id]);
    const seq = await maxSeq();
    await tick();
    expect((await interestRow(first.id))!.status).toBe("expired");
    const refunded = await q(`select * from events where name='tokens_refunded' and props->>'interest_id'=$1`, [first.id]);
    expect(refunded, "one refund, to the bot").toHaveLength(1);
    expect([refunded[0]!.user_id, Number(refunded[0]!.props.amount_refunded)]).toEqual([bot.id, 3]);
    const after = await account(bot.id);
    expect(after!.daily_spend, "a refund does not give spend back").toBe(before!.daily_spend);
    expect(after!.balance).toBeGreaterThanOrEqual(before!.balance); // the refund came back (other testers may have cost it elsewhere)
    expect(await account(tester.userId), "the tester paid nothing and is refunded nothing").toMatchObject({ balance: 10, daily_spend: 0 });

    // one opening per pair, ever: more sweeps, still a single interest from the bot to this tester
    await tick(); await tick();
    expect(await q(`select 1 from interests where sender_id=$1 and recipient_id=$2`, [bot.id, tester.userId]), "never opens twice to the same person").toHaveLength(1);
    await tester.page.reload({ waitUntil: "networkidle" });
    tester.active = "discover";
    expect(await tester.inboxNames()).not.toContain(bot.name);
    await checkSetApart(browser, seq, [tester.userId, bot.id]);
  } finally {
    await tester.close();
  }
});

test("a bot with no allowance acts on nothing and writes no refusals", async ({ browser }) => {
  const tester = await Tester.create(browser, { label: "BotBroke" });
  try {
    const bot = await pickBot(tester.userId);
    await setBot(bot.id);
    await resetBot(bot.id, 0, DAILY_SPEND_CAP);
    const seq = await maxSeq();
    await tick(); await tick();
    expect(await q(`select 1 from interests where sender_id=$1 and recipient_id=$2`, [bot.id, tester.userId])).toHaveLength(0);
    const events = new Events((await Events.since(seq, [bot.id])).rows);
    expect(events.count("interest_rejected"), "no refusal rows written on every sweep").toBe(0);
    expect(events.count("tokens_spent")).toBe(0);
    expect(await account(bot.id)).toMatchObject({ balance: 0, daily_spend: DAILY_SPEND_CAP });
  } finally {
    await tester.close();
  }
});

test("on the tester's own requests: opening the Inbox lets a waiting bot act, without the daily job", async ({ browser }) => {
  const tester = await Tester.create(browser, { label: "BotRequest" });
  try {
    const bot = await pickBot(tester.userId);
    await setBot(bot.id);
    await resetBot(bot.id);
    // the tester's own requests are throttled to one tick per 20 seconds per person
    await tester.page.waitForTimeout(21_000);
    const names: string[] = [];
    for (let attempt = 0; attempt < 3 && !names.includes(bot.name); attempt += 1) {
      names.splice(0, names.length, ...(await tester.inboxNames()));
    }
    expect(names, "the bot's interest arrived through the tester's own request").toContain(bot.name);
    const row = (await q(`select * from interests where sender_id=$1 and recipient_id=$2`, [bot.id, tester.userId]))[0]!;
    expect([row.level, Number(row.cost), row.status]).toEqual(["standard", COST.standard, "pending"]);
  } finally {
    await tester.close();
  }
});
