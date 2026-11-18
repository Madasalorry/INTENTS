import { expect, test } from "@playwright/test";
import { t } from "../../../src/lib/copy.ts";
import { verifySend } from "../../lib/checks.ts";
import { maxSeq, q } from "../../lib/db.ts";
import { account, Events, interestRow } from "../../lib/events.ts";
import { expectedDiscover } from "../../lib/oracle.ts";
import { BADGE } from "../../lib/rules.ts";
import { Tester } from "../../lib/tester.ts";

const DISMISSED_COLOUR = "rgb(224, 96, 106)"; // --color-dismissed #e0606a

/** Sender taps Standard on the recipient's card in Discover; the full five-way check runs. */
async function sendStandard(sender: Tester, recipient: Tester) {
  const seqBefore = await maxSeq();
  expect(await sender.openInDiscover(recipient.name), `${recipient.name} is in ${sender.name}'s Discover`).toBe(true);
  const pos = await sender.position();
  const uiBefore = await sender.headerBalance();
  const tappedAt = Date.now();
  const call = await sender.choose("standard");
  await expect.poll(() => sender.headerBalance()).toBe(uiBefore - 1);
  return verifySend({
    sender, recipient, level: "standard", call, uiBefore, uiAfter: await sender.headerBalance(), dailySpendBefore: 0,
    seqBefore, tappedAt, list: "discover", position: pos.index,
  });
}

/** The Dismissed section of the Inbox on screen. */
const dismissedSection = (p: Tester) => p.page.locator("section").filter({ has: p.page.getByRole("heading", { name: t("inboxDismissedTitle"), exact: true }) });

test("dismissed list: a dismissal moves the person to the foot of the recipient's own Inbox, struck through, with no actions, and nobody else sees anything", async ({ browser }) => {
  const sender = await Tester.create(browser, { label: "LSnd" });
  const recip = await Tester.create(browser, { label: "LRec" });
  try {
    const { interestId } = await sendStandard(sender, recip);
    expect(await sender.headerBalance()).toBe(9);
    const senderAccount = await account(sender.userId);
    expect(senderAccount).toMatchObject({ balance: 9, daily_spend: 1 });

    // ---- (a) before: the card is a pending card and there is no Dismissed section yet
    // The person who will be listed is the sender: "<name>, <age> · <city>" from their stored profile.
    const senderFacts = (await q(`select display_name, age, city from profiles where user_id=$1`, [sender.userId]))[0]!;
    const entry = `${senderFacts.display_name}, ${senderFacts.age} · ${senderFacts.city}`;
    expect(await recip.inboxNames()).toContain(sender.name);
    await expect(recip.inboxCard(sender.name)).toBeVisible();
    await expect(dismissedSection(recip), "nothing dismissed yet, so no Dismissed section").toHaveCount(0);

    // ---- the recipient taps "Not for me"
    const dismissBtn = recip.inboxCard(sender.name).getByRole("button", { name: t("notForMe") });
    await recip.hydrated(dismissBtn);
    await dismissBtn.click();
    await expect(recip.inboxCard(sender.name), "the card leaves the pending cards").toHaveCount(0);
    await recip.settle();
    expect((await interestRow(interestId))!.status).toBe("dismissed");

    // the Dismissed section appears with heading, note and the person: name, age and city
    const section = dismissedSection(recip);
    await expect(section).toHaveCount(1);
    await expect(section.getByRole("heading", { name: t("inboxDismissedTitle"), exact: true })).toBeVisible();
    await expect(section.getByText(t("inboxDismissedNote"), { exact: true })).toBeVisible();
    const items = section.locator("li");
    await expect(items).toHaveCount(1);
    const item = items.filter({ hasText: sender.name });
    await expect(item).toHaveText(entry);
    expect(entry, "the entry carries the sender's name, age and city").toBe(`${sender.name}, 30 · London`);

    // at the foot: after every pending card that is left (the seeded sample interest stays pending)
    const lastCard = recip.page.locator("article").last();
    await expect(lastCard, "other pending cards remain above the list").toBeVisible();
    const cardBox = (await lastCard.boundingBox())!;
    const sectionBox = (await section.boundingBox())!;
    expect(sectionBox.y, "the Dismissed section sits below the last pending card").toBeGreaterThanOrEqual(cardBox.y + cardBox.height - 1);
    expect(await recip.page.locator("article").filter({ has: section }).count(), "the list is not inside a card").toBe(0);

    // ---- (b) struck through, dismissed colour, no actions, no badge, no cost
    const style = await item.evaluate((el) => {
      const s = getComputedStyle(el);
      return { line: s.textDecorationLine, colour: s.color, decoColour: s.textDecorationColor };
    });
    expect(style.line, "struck through").toContain("line-through");
    expect(style.colour, "--color-dismissed").toBe(DISMISSED_COLOUR);
    expect(style.decoColour, "the strike line has the same colour").toBe(DISMISSED_COLOUR);
    expect(await section.getByRole("button").count(), "no buttons in the Dismissed section").toBe(0);
    expect(await section.locator("a, input, select, textarea, [role=button]").count(), "nothing to tap in the section").toBe(0);
    const sectionText = await section.innerText();
    for (const word of Object.values(BADGE)) expect(sectionText, `no badge word "${word}"`).not.toContain(word);
    expect(sectionText.toLowerCase(), "no cost, balance or INTENTS wording").not.toMatch(/spent|balance|cost|token|\bintents?\b/);
    const itemText = await item.innerText();
    expect(itemText.replace(sender.name, "").replace(`, ${senderFacts.age}`, ""), "no digits other than the name and age (no cost or balance)").not.toMatch(/\d/);
    // ---- (c) persisted: a reload and a fresh Inbox still show it, served by the server
    await recip.reload();
    const callsBefore = recip.calls.length;
    await recip.tab("inbox");
    await expect.poll(async () => (await recip.settle(), recip.calls.slice(callsBefore).some((c) => c.fn === "listDismissed"))).toBe(true);
    const reloaded = recip.callsTo("listDismissed").at(-1)!;
    expect(reloaded.status).toBe(200);
    expect(reloaded.result.items.map((i: any) => i.interest_id), "the server returns the dismissed person").toContain(interestId);
    // what the server sends is the person only: no badge, level, cost or balance
    const servedItem = reloaded.result.items.find((i: any) => i.interest_id === interestId);
    expect(Object.keys(servedItem).sort(), "listDismissed answers with the person only").toEqual(["interest_id", "sender"]);
    expect(Object.keys(servedItem.sender).sort()).toEqual(["age", "city", "display_name", "profile_id"]);
    expect(JSON.stringify(reloaded.result)).not.toMatch(/"cost"|"level"|"badge"|balance/);
    await expect(dismissedSection(recip).locator("li").filter({ hasText: sender.name })).toHaveText(entry);
    await expect(recip.inboxCard(sender.name), "and the card does not come back").toHaveCount(0);
    const styleAfter = await dismissedSection(recip).locator("li").first().evaluate((el) => [getComputedStyle(el).textDecorationLine, getComputedStyle(el).color]);
    expect(styleAfter[0]).toContain("line-through");
    expect(styleAfter[1]).toBe(DISMISSED_COLOUR);

    // ---- (e) viewing the list writes no analytics event of its own
    const seq = await maxSeq();
    const listCallsBefore = recip.callsTo("listDismissed").length;
    await recip.tab("inbox", { fresh: true }); // leaves and comes back: loads listInbox and listDismissed again
    await expect(dismissedSection(recip).locator("li").filter({ hasText: sender.name })).toHaveText(entry);
    await recip.settle();
    expect(recip.callsTo("listDismissed").length, "the Inbox asked for the Dismissed list again").toBeGreaterThan(listCallsBefore);
    const written = await q(`select name, props from events where seq > $1 order by seq`, [seq]);
    // Opening a screen already writes screen_viewed (once per screen) and the Inbox its once-per-session inbox_displayed.
    const normal = new Set(["screen_viewed", "inbox_displayed"]);
    expect(written.filter((e) => !normal.has(e.name)).map((e) => e.name), "nothing but the normal screen events was written").toEqual([]);
    expect(written.filter((e) => e.name === "screen_viewed").map((e) => e.props.screen).sort(), "one screen_viewed per screen opened").toEqual(["inbox", "you"]);
    expect(written.filter((e) => e.name === "inbox_displayed"), "inbox_displayed is once per session, so not again").toHaveLength(0);
    expect(JSON.stringify(written), "no event mentions the dismissed list").not.toMatch(/dismissed_list|listDismissed|inboxDismissed/);
    // and the dismissal itself is the only event of its kind, written once, at the time
    expect(await q(`select count(*)::int as n from events where name='interest_dismissed' and props->>'interest_id'=$1`, [interestId]).then((r) => r[0]!.n)).toBe(1);

    // ---- (d) the sender sees nothing and gets nothing back
    expect(await account(sender.userId), "no refund, no change for the sender").toEqual(senderAccount);
    expect(await sender.headerBalance()).toBe(9);
    const sinceSender = sender.calls.length;
    await sender.tab("inbox", { fresh: true });
    await expect.poll(async () => (await sender.settle(), sender.calls.slice(sinceSender).some((c) => c.fn === "listDismissed"))).toBe(true);
    await expect(dismissedSection(sender), "no Dismissed section for the sender").toHaveCount(0);
    expect(await sender.page.locator("li").filter({ hasText: recip.name }).count()).toBe(0);
    expect(sender.callsTo("listDismissed").at(-1)!.result.items, "the sender has dismissed nobody").toEqual([]);
    await expect(sender.page.getByText(recip.name), "the recipient appears nowhere on the sender's Inbox").toHaveCount(0);
    const expected = await expectedDiscover(sender.userId);
    expect(expected.list.map((p) => p.name), "the oracle hides the recipient from the sender's Discover").not.toContain(recip.name);
    expect(await sender.discoverNames(), "and so does the app").not.toContain(recip.name);
    expect(await sender.headerBalance(), "the sender's balance did not change").toBe(9);
    expect(sender.calls.some((c) => JSON.stringify(c.result ?? "").includes(interestId) && /dismiss/i.test(JSON.stringify(c.result))), "no response to the sender mentions the dismissal").toBe(false);
    expect(await account(sender.userId)).toEqual(senderAccount);
    const toSender = await Events.since(seq, [sender.userId]);
    toSender.none("tokens_refunded");
  } finally {
    await Promise.all([sender.close(), recip.close()]);
  }
});

test("dismissed list: a person the recipient later blocks drops out of it", async ({ browser }) => {
  const sender = await Tester.create(browser, { label: "BSnd" });
  const recip = await Tester.create(browser, { label: "BRec" });
  try {
    // Two people are dismissed, only one is blocked afterwards. The second is the built-in sample profile whose
    // interest every new person starts with (seeded, "Sam"): it keeps the test to two real people, because the
    // audit allows a session to involve at most two real people.
    const other = { name: "Sam", userId: "sample-sam" };
    await sendStandard(sender, recip);
    await recip.tab("inbox", { fresh: true });
    for (const who of [sender, other]) {
      const btn = recip.inboxCard(who.name).getByRole("button", { name: t("notForMe") });
      await recip.hydrated(btn);
      await btn.click();
      await expect(recip.inboxCard(who.name)).toHaveCount(0);
      await recip.settle();
    }
    const list = dismissedSection(recip).locator("li");
    await expect(list).toHaveCount(2);
    await expect(list.filter({ hasText: sender.name })).toBeVisible();
    await expect(list.filter({ hasText: other.name })).toBeVisible();

    // A dismissed person has no card and no button, and Discover hides the pair, so the screen has no
    // block control for them. The recipient's own signed-in session calls the same server function the
    // Inbox card's "Block" uses.
    const before = await maxSeq();
    const blocked = await recip.callServerFn("blockPerson", { otherId: sender.userId });
    expect(blocked.status).toBe(200);
    expect(blocked.result).toMatchObject({ ok: true, blocked: true, notified: false, refunded: false });
    expect((await q(`select 1 from blocks where blocker_id=$1 and blocked_id=$2`, [recip.userId, sender.userId])).length).toBe(1);
    // no refund, nobody told
    expect((await Events.since(before, [sender.userId, recip.userId])).count("tokens_refunded")).toBe(0);
    expect(await account(sender.userId)).toMatchObject({ balance: 9, daily_spend: 1 });

    // the blocked person is gone from the list at once on the next load; the other stays
    await recip.reload();
    const seen = recip.calls.length;
    await recip.tab("inbox");
    await expect.poll(async () => (await recip.settle(), recip.calls.slice(seen).some((c) => c.fn === "listDismissed"))).toBe(true);
    const served = recip.callsTo("listDismissed").at(-1)!.result.items.map((i: any) => i.sender.display_name);
    expect(served, "the server leaves the blocked person out").toEqual([other.name]);
    await expect(list).toHaveCount(1);
    await expect(list.filter({ hasText: other.name })).toBeVisible();
    await expect(recip.page.getByText(sender.name), "the blocked person is nowhere on the Inbox").toHaveCount(0);

    // blocking the last one removes the section itself
    expect((await recip.callServerFn("blockPerson", { otherId: other.userId })).result).toMatchObject({ ok: true });
    await recip.reload();
    await recip.tab("inbox");
    await expect(dismissedSection(recip)).toHaveCount(0);
    expect(recip.callsTo("listDismissed").at(-1)!.result.items).toEqual([]);

    // the interest rows are untouched by the block: still dismissed, still no refund
    const rows = await q(`select status from interests where recipient_id=$1 and sender_id = any($2) order by created_at`, [recip.userId, [sender.userId, other.userId]]);
    expect(rows.map((r) => r.status)).toEqual(["dismissed", "dismissed"]);
  } finally {
    await Promise.all([sender.close(), recip.close()]);
  }
});
