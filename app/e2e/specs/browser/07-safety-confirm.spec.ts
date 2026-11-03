import { expect, test } from "@playwright/test";
import { t } from "../../../src/lib/copy.ts";
import { maxSeq, q } from "../../lib/db.ts";
import { account, Events } from "../../lib/events.ts";
import { Tester } from "../../lib/tester.ts";

const blockRows = (blocker: string, blocked: string) =>
  q(`select 1 from blocks where blocker_id=$1 and blocked_id=$2`, [blocker, blocked]);

test("Block from the Inbox asks first: Not now changes nothing; Block blocks quietly, with no refund", async ({ browser }) => {
  const sender = await Tester.create(browser, { label: "Sender" });
  const recip = await Tester.create(browser, { label: "Recip" });
  try {
    expect(await sender.openInDiscover(recip.name), `${recip.name} is in ${sender.name}'s Discover`).toBe(true);
    await sender.choose("standard");

    await recip.tab("inbox", { fresh: true });
    const card = recip.inboxCard(sender.name);
    await expect(card).toBeVisible();
    const blockBtn = card.getByRole("button", { name: t("block"), exact: true });
    await recip.hydrated(blockBtn);
    const seqBefore = await maxSeq();
    const accountsBefore = { s: await account(sender.userId), r: await account(recip.userId) };
    const callsBefore = recip.calls.length;

    // 1. The confirm: locked docs/12 wording, Not now has focus first
    await blockBtn.click();
    const dialog = recip.page.getByRole("alertdialog");
    await expect(dialog.getByText(t("blockConfirmTitle", { name: sender.name }), { exact: true })).toBeVisible();
    await expect(dialog.getByText(t("blockConfirmBody"), { exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: t("notNow") })).toBeFocused();

    // 2. Not now: nothing is called, stored or hidden
    await dialog.getByRole("button", { name: t("notNow") }).click();
    await expect(dialog).toBeHidden();
    await recip.settle();
    expect(recip.calls.slice(callsBefore).some((c) => c.fn === "blockPerson"), "Not now does not block").toBe(false);
    expect(await blockRows(recip.userId, sender.userId)).toHaveLength(0);
    await expect(card).toBeVisible();

    // 3. Block: one block, the card leaves, no refund, no balance change, nobody told
    await blockBtn.click();
    await dialog.getByRole("button", { name: t("block"), exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(card).toHaveCount(0);
    await recip.settle();
    const blockCalls = recip.calls.slice(callsBefore).filter((c) => c.fn === "blockPerson");
    expect(blockCalls, "exactly one block call").toHaveLength(1);
    expect(blockCalls[0]!.result).toMatchObject({ ok: true, blocked: true, notified: false, refunded: false });
    expect(await blockRows(recip.userId, sender.userId)).toHaveLength(1);
    expect((await Events.since(seqBefore, [sender.userId, recip.userId])).count("tokens_refunded"), "no refund").toBe(0);
    expect({ s: await account(sender.userId), r: await account(recip.userId) }, "no balance changes").toEqual(accountsBefore);
  } finally {
    await Promise.all([sender.close(), recip.close()]);
  }
});
