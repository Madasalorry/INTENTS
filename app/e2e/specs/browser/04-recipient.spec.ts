import { expect, test } from "@playwright/test";
import { t } from "../../../src/lib/copy.ts";
import { refundNote } from "../../../src/lib/intents-notices.ts";
import { BASE_URL } from "../../lib/config.mjs";
import { observe, verifySend } from "../../lib/checks.ts";
import { maxSeq, q } from "../../lib/db.ts";
import { account, Events, interestRow, ms } from "../../lib/events.ts";
import { ANY_BADGE, BADGE, COST, TIER } from "../../lib/rules.ts";
import { Tester } from "../../lib/tester.ts";

/** Sender S taps `level` on R's card in Discover and the full five-way check runs. */
async function send(sender: Tester, recipient: Tester, level: "standard" | "high" | "strong", spentBefore: number) {
  const seqBefore = await maxSeq();
  expect(await sender.openInDiscover(recipient.name), `${recipient.name} is in ${sender.name}'s Discover`).toBe(true);
  const pos = await sender.position();
  const uiBefore = await sender.headerBalance();
  const tappedAt = Date.now();
  const call = await sender.choose(level);
  await expect.poll(() => sender.headerBalance()).toBe(uiBefore - COST[level]);
  return verifySend({
    sender, recipient, level, call, uiBefore, uiAfter: await sender.headerBalance(), dailySpendBefore: spentBefore,
    seqBefore, tappedAt, list: "discover", position: pos.index,
  });
}

test("interest received, opened, answered with interest back: a match, a conversation, an unmatch - and every record agrees", async ({ browser }) => {
  const sender = await Tester.create(browser, { label: "Snd" });
  const recip = await Tester.create(browser, { label: "Rec" });
  try {
    // ---- the sender allocates High (3)
    const { interestId } = await send(sender, recip, "high", 0);

    // ---- what the recipient sees: a badge, never the cost or the sender's balance
    const inboxStart = await maxSeq();
    const names = await recip.inboxNames();
    expect(names, "the sender is in the recipient's Inbox").toContain(sender.name);
    const card = recip.inboxCard(sender.name);
    await expect(card.locator("p").filter({ hasText: new RegExp(`^${BADGE.high}$`) })).toBeVisible();
    const cardText = await card.innerText();
    expect(cardText, "card shows no sender balance").not.toMatch(/\b7\b/);
    expect(cardText.toLowerCase(), "card shows no cost or balance wording about the sender").not.toMatch(/spent|balance|cost/);
    const listCall = recip.callsTo("listInbox").at(-1)!;
    const item = listCall.result.items.find((i: any) => i.interest_id === interestId);
    expect(Object.keys(item).sort(), "the Inbox response carries the badge and the level (ring tint only) and no cost").toEqual(["badge", "interest_id", "level", "sender"]);
    expect(item.badge).toBe(BADGE.high);
    expect(JSON.stringify(listCall.result)).not.toMatch(/"cost"|balance/);

    // inbox_displayed: once per session and list; a reload must not add another
    const inboxEvents = await Events.since(inboxStart, [recip.userId]);
    const shown = inboxEvents.one("inbox_displayed", (e) => e.user_id === recip.userId);
    const shownItem = shown.props.items.find((i: any) => i.interest_id === interestId);
    expect(shownItem, "inbox_displayed lists this interest").toBeTruthy();
    expect([shownItem.badge, shownItem.sender_id, shown.props.count]).toEqual([BADGE.high, sender.userId, 2]); // + the seeded sample-sam interest
    expect(shown.session_id).toBe(recip.sessionId);
    await recip.page.reload({ waitUntil: "networkidle" });
    await recip.tab("inbox", { fresh: true });
    expect((await Events.since(inboxStart, [recip.userId])).count("inbox_displayed"), "reload does not duplicate inbox_displayed").toBe(1);

    // interest_opened: only when the recipient opens the profile; once per interest
    expect((await Events.since(inboxStart, [recip.userId])).count("interest_opened"), "listing is not opening").toBe(0);
    const openSeq = await maxSeq();
    await recip.openFromInbox(sender.name);
    await recip.tab("inbox", { fresh: true });
    await recip.openFromInbox(sender.name);
    const opened = (await Events.since(openSeq, [recip.userId])).one("interest_opened", (e) => e.props.interest_id === interestId);
    expect([opened.subject_id, opened.props.recipient_id, opened.props.sender_id, opened.props.level]).toEqual([recip.userId, recip.userId, sender.userId, "high"]);
    expect(opened.session_id).toBe(recip.sessionId);

    // ---- the recipient accepts for free (Free_RSVP): no tokens spent, both match levels are sender's
    const senderBalanceBefore = (await account(sender.userId))!;
    expect(await recip.headerBalance()).toBe(10);
    const seqBefore = await maxSeq();
    const call = await recip.accept();
    await expect(recip.page.getByText(t("chatEmpty")).or(recip.page.getByText(t("matchTitle")))).toBeVisible();
    await expect.poll(() => recip.headerBalance()).toBe(10); // free: no spend

    // ---- the match, stored
    expect(call.result).toMatchObject({ ok: true, refunded: false });
    const match = (await q(`select * from matches where id=$1`, [call.result.match_id]))[0]!;
    // Both levels are the sender's level (Free_RSVP: mirror sender's choice)
    expect([match.user_a_id, match.user_b_id, match.level_a, match.level_b, match.active]).toEqual([sender.userId, recip.userId, "high", "high", true]);
    expect((await interestRow(interestId))!.status).toBe("matched");
    // no tokens moved for anyone; acceptInterest is free
    expect(await account(sender.userId)).toMatchObject({ balance: senderBalanceBefore.balance, daily_spend: senderBalanceBefore.daily_spend });
    expect(await account(recip.userId)).toMatchObject({ balance: 10, daily_spend: 0 });

    // ---- the match, in analytics
    const ev = await Events.since(seqBefore, [sender.userId, recip.userId]);
    const created = ev.one("match_created", (e) => e.props.match_id === match.id);
    // Both levels mirror the sender's level (free_rsvp)
    expect(created.props).toMatchObject({ user_a_id: sender.userId, user_b_id: recip.userId, level_a: "high", level_b: "high" });
    if (created.user_id == null || created.subject_id == null || created.account_type == null) {
      observe("analytics", `match_created has no user_id, subject_id or account_type (user_id=${created.user_id}, subject_id=${created.subject_id}, account_type=${created.account_type}): it is attributed to neither person, so per-person event queries and the real/demo/sample split cannot see it. Its session_id is ${created.session_id === recip.sessionId ? "the replying person's" : String(created.session_id)}.`);
    }
    const back = ev.one("interest_reciprocated");
    // Free_RSVP: cost is 0, free_rsvp flag set; reciprocal_level is sender's level
    expect(back.props).toMatchObject({ recipient_id: recip.userId, sender_id: sender.userId, original_interest_id: interestId, reciprocal_level: "high", reciprocal_cost: 0, free_rsvp: true });
    expect(back.subject_id).toBe(recip.userId);
    expect(ev.count("match_created"), "exactly one match event").toBe(1);
    // No tokens_spent for free accept; order: interest_sent, interest_received, interest_reciprocated, match_created
    const order = ["interest_sent", "interest_received", "interest_reciprocated", "match_created"].map((n) => Number(ev.named(n)[0]!.seq));
    expect(order, "match events are written in order").toEqual([...order].sort((a, b) => a - b));
    ev.none("tokens_refunded"); // no refund on match
    ev.none("tokens_spent", (e) => e.user_id === recip.userId); // free accept: no spend

    // ---- both see the match in Chat: only their own level (as Low / Medium / High), never the other's
    await sender.tab("chat", { fresh: true });
    await expect(sender.page.getByText(`You · ${TIER.high}`)).toBeVisible();
    await expect(sender.page.getByText(recip.name, { exact: true })).toBeVisible();
    await expect(sender.page.getByText(ANY_BADGE), "the other person's level is not shown").toHaveCount(0);
    await recip.tab("chat", { fresh: true });
    // Both match levels are sender's (high), so recipient also sees High
    await expect(recip.page.getByText(`You · ${TIER.high}`)).toBeVisible();
    await expect(recip.page.getByText(sender.name, { exact: true })).toBeVisible();
    await expect(recip.page.getByText(ANY_BADGE), "the other person's level is not shown").toHaveCount(0);

    // ---- messages: first flag, lengths, ordering, no body in analytics
    const msgSeq = await maxSeq();
    const say = async (who: Tester, text: string) => {
      const box = who.page.getByPlaceholder(t("messagePlaceholder"));
      await box.fill(text);
      await who.page.getByRole("button", { name: t("sayHello") }).click();
      await expect(who.page.getByText(text, { exact: true })).toBeVisible();
      await who.settle();
    };
    await say(sender, "Hello there");
    await say(recip, "Hi back, this is a test");
    await say(sender, "Great");
    const msgs = (await Events.since(msgSeq, [sender.userId, recip.userId])).named("message_sent");
    expect(msgs.map((m) => [m.props.sender_id, m.props.message_length, m.props.is_first_message])).toEqual([
      [sender.userId, 11, true], [recip.userId, 23, false], [sender.userId, 5, false],
    ]);
    expect(JSON.stringify(msgs.map((m) => m.props)), "message text is never recorded").not.toMatch(/Hello there|Hi back|Great/);
    expect((await q(`select count(*)::int as n from messages where match_id=$1`, [match.id]))[0]!.n).toBe(3);
    if (msgs.some((m) => m.session_id == null)) observe("analytics", "message_sent events carry no session_id (the other events of the same journey do), so a session's messages cannot be attributed by session.");
    // the recipient sees the sender's message
    await recip.tab("chat", { fresh: true });
    await expect(recip.page.getByText("Hello there", { exact: true })).toBeVisible();

    // ---- unmatch: no refund, no notice, pair closed for good
    const beforeUn = { s: await account(sender.userId), r: await account(recip.userId) };
    const unSeq = await maxSeq();
    // Unmatch asks first (docs/12 "Unmatch confirm"): Not now keeps the match, Unmatch ends it
    await recip.page.getByRole("button", { name: t("unmatch") }).click();
    const unDialog = recip.page.getByRole("alertdialog");
    await expect(unDialog.getByText(t("unmatchConfirmTitle", { name: sender.name }), { exact: true })).toBeVisible();
    await expect(unDialog.getByText(t("unmatchConfirmBody"), { exact: true })).toBeVisible();
    await expect(unDialog.getByRole("button", { name: t("notNow") })).toBeFocused();
    await unDialog.getByRole("button", { name: t("notNow") }).click();
    await expect(unDialog).toBeHidden();
    await recip.settle();
    expect((await q(`select active from matches where id=$1`, [match.id]))[0], "Not now keeps the match").toMatchObject({ active: true });
    await recip.page.getByRole("button", { name: t("unmatch") }).click();
    await unDialog.getByRole("button", { name: t("unmatch"), exact: true }).click();
    await expect(recip.page.getByText(t("chatRemoved"))).toBeVisible();
    await recip.settle();
    expect((await q(`select active, ended_at from matches where id=$1`, [match.id]))[0]).toMatchObject({ active: false });
    // Free_RSVP: no reply interest; only the original interest is unmatched
    expect((await interestRow(interestId))!.status).toBe("unmatched");
    expect({ s: await account(sender.userId), r: await account(recip.userId) }, "no refund on unmatch").toEqual(beforeUn);
    const un = (await Events.since(unSeq, [sender.userId, recip.userId]));
    expect(un.one("unmatch").props).toMatchObject({ match_id: match.id, user_id: recip.userId, initiated_by: recip.userId, reason: "unmatch" });
    un.none("tokens_refunded");
    await sender.tab("chat", { fresh: true });
    await expect(sender.page.getByText(t("chatEmpty"))).toBeVisible(); // quiet: the other person just stops seeing the match
    // one match per pair, ever
    expect((await q(`select count(*)::int as n from matches where (user_a_id=$1 and user_b_id=$2) or (user_a_id=$2 and user_b_id=$1)`, [sender.userId, recip.userId]))[0]!.n).toBe(1);
  } finally {
    await Promise.all([sender.close(), recip.close()]);
  }
});

test("a recipient who dismisses: interest closed, no refund, no notice to the sender, pair hidden both ways", async ({ browser }) => {
  const sender = await Tester.create(browser, { label: "DSnd" });
  const recip = await Tester.create(browser, { label: "DRec" });
  try {
    const { interestId } = await send(sender, recip, "standard", 0);
    expect(await sender.headerBalance()).toBe(9);
    await recip.tab("inbox", { fresh: true });
    const seq = await maxSeq();
    await recip.inboxCard(sender.name).getByRole("button", { name: t("notForMe") }).click();
    await expect(recip.inboxCard(sender.name)).toHaveCount(0);
    await recip.settle();

    expect((await interestRow(interestId))!.status).toBe("dismissed");
    // no refund, nothing changes for the sender
    expect(await account(sender.userId)).toMatchObject({ balance: 9, daily_spend: 1 });
    const ev = await Events.since(seq, [sender.userId, recip.userId]);
    const d = ev.one("interest_dismissed");
    expect(d.props).toMatchObject({ recipient_id: recip.userId, sender_id: sender.userId, interest_id: interestId, level: "standard", list: "inbox", position: expect.any(Number) });
    expect(d.subject_id).toBe(recip.userId);
    expect(d.session_id ?? recip.sessionId, "dismissal is attributed to the recipient's session").toBe(recip.sessionId);
    ev.none("tokens_refunded");
    ev.none("interest_received", (e) => e.props.interest_id === interestId); // nothing new written for the sender
    // nobody is told: the sender's screen and responses carry no sign of it
    await sender.tab("inbox", { fresh: true });
    await sender.tab("discover", { fresh: true });
    expect(await sender.discoverNames(), "a dismissal hides the pair from the sender's Discover").not.toContain(recip.name);
    expect(await recip.discoverNames(), "and from the recipient's").not.toContain(sender.name);
    expect(sender.calls.some((c) => JSON.stringify(c.result ?? "").includes("dismiss")), "no response to the sender mentions a dismissal").toBe(false);
    // dismissed twice is not possible
    const again = await recip.ctx.request.post(`${BASE_URL}/api/v1/interests`, { data: { recipient_id: sender.userId, level: "standard" } });
    expect(again.status(), "a send between a dismissed pair is refused").toBe(409);
    expect(await again.json()).toEqual({ error: "pair_unavailable" });
  } finally {
    await Promise.all([sender.close(), recip.close()]);
  }
});

test("no response: the interest stays pending, a repeat is refused, then expiry refunds the original cost exactly once", async ({ browser }) => {
  const sender = await Tester.create(browser, { label: "XSnd" });
  const recip = await Tester.create(browser, { label: "XRec" });
  try {
    const { interestId } = await send(sender, recip, "strong", 0);
    expect(await sender.headerBalance()).toBe(5);

    // the recipient does nothing: still pending after viewing the inbox
    await recip.inboxNames();
    expect((await interestRow(interestId))!.status).toBe("pending");

    // a repeat is refused with 409 and spends nothing (one pending interest per pair)
    const seq = await maxSeq();
    const repeat = await sender.ctx.request.post(`${BASE_URL}/api/v1/interests`, { data: { recipient_id: recip.userId, level: "standard" } });
    expect(repeat.status()).toBe(409);
    expect(await repeat.json()).toEqual({ error: "active_interest_exists" });
    expect(await account(sender.userId)).toMatchObject({ balance: 5, daily_spend: 5 });
    const rej = (await Events.since(seq, [sender.userId])).one("interest_rejected");
    expect(rej.props).toMatchObject({ reason: "active_interest_exists", level: "standard", balance: 5, daily_spend: 5 });
    (await Events.since(seq, [sender.userId])).none("tokens_spent");

    // time passes: the test makes the interest 7 days old in the TEST database only
    await q(`update interests set expires_at = now() - interval '1 minute', created_at = now() - interval '7 days 1 minute' where id=$1`, [interestId]);
    const cronSeq = await maxSeq();
    const cron = () => fetch(`${BASE_URL}/api/cron/expire`, { headers: { authorization: "Bearer e2e-cron-secret" } });
    expect((await cron()).status).toBe(200);

    expect((await interestRow(interestId))!.status).toBe("expired");
    expect(await account(sender.userId), "refund of 5 once; daily_spend unchanged").toMatchObject({ balance: 10, daily_spend: 5 });
    const ev = await Events.since(cronSeq, [sender.userId, recip.userId]);
    const exp = ev.one("interest_expired", (e) => e.props.interest_id === interestId);
    expect(exp.props).toMatchObject({ user_id: sender.userId, profile_id: recip.userId, level: "strong", days_alive: 7 });
    const ref = ev.one("tokens_refunded", (e) => e.props.interest_id === interestId);
    expect(ref.props).toMatchObject({ user_id: sender.userId, amount_refunded: 5, balance_before: 5, balance_after: 10, reason: "expired", level: "strong" });
    expect(ref.subject_id).toBe(sender.userId);
    expect(Number(exp.seq)).toBeLessThan(Number(ref.seq));

    // running the job again (or any list/send path) changes nothing
    const again = await maxSeq();
    await cron(); await cron();
    expect(await account(sender.userId)).toMatchObject({ balance: 10, daily_spend: 5 });
    expect((await Events.since(again, [sender.userId])).count("tokens_refunded"), "no double refund").toBe(0);
    expect((await q(`select count(*)::int as n from events where name='tokens_refunded' and props->>'interest_id'=$1`, [interestId]))[0]!.n).toBe(1);

    // the sender is told once, in words, and the recipient's Inbox no longer has it
    await sender.page.reload({ waitUntil: "networkidle" });
    // The notice shows on the Inbox tab only (PR 148): not on the tab the app opens on.
    await expect(sender.page.getByText(refundNote(recip.name, 5))).toBeHidden();
    await sender.tab("inbox");
    await expect(sender.page.getByText(refundNote(recip.name, 5))).toBeVisible();
    expect(await recip.inboxNames()).not.toContain(sender.name);
    // after expiry the sender may express interest again, and pays again
    const second = await send(sender, recip, "standard", 5);
    expect(second.interestId).not.toBe(interestId);
    expect(await account(sender.userId)).toMatchObject({ balance: 9, daily_spend: 6 });
    expect(ms((await interestRow(second.interestId))!.created_at)).toBeGreaterThan(ms((await interestRow(interestId))!.created_at));
  } finally {
    await Promise.all([sender.close(), recip.close()]);
  }
});
