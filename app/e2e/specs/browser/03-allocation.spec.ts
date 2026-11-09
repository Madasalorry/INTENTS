import { expect, test } from "@playwright/test";
import { t } from "../../../src/lib/copy.ts";
import { verifySend } from "../../lib/checks.ts";
import { account, Events } from "../../lib/events.ts";
import { maxSeq, q } from "../../lib/db.ts";
import { COST } from "../../lib/rules.ts";
import { LEVELS, Tester, type Level } from "../../lib/tester.ts";

test("one sender allocates at every level: costs, balance, stored rows and analytics agree", async ({ browser }) => {
  const sender = await Tester.create(browser, { label: "Sender" });
  const recipients = await Promise.all(LEVELS.map((_, i) => Tester.create(browser, { label: `Rcpt${i}` })));
  try {
    let spentSoFar = 0;
    for (const [i, level] of LEVELS.entries()) {
      const recipient = recipients[i]!;
      const seqBefore = await maxSeq();
      expect(await sender.openInDiscover(recipient.name), `${recipient.name} is in the sender's Discover`).toBe(true);
      const pos = await sender.position();
      const uiBefore = await sender.headerBalance();
      expect(uiBefore).toBe(10 - spentSoFar);
      // the sender's Express interest sheet shows what is left today and the three levels with their
      // costs; closing it with "Not now" sends and spends nothing
      await sender.page.getByRole("button", { name: t("expressInterest"), exact: true }).click();
      const sheet = sender.page.getByRole("dialog");
      await expect(sheet.getByText(t("tokensLeftToday", { n: uiBefore }), { exact: true }), "tokens left in the sheet").toBeVisible();
      for (const [lvl, label] of [["standard", t("costStandard")], ["high", t("costHigh")], ["strong", t("costStrong")]] as const) {
        await expect(sheet.getByText(label, { exact: true }), `cost label for ${lvl}`).toBeVisible();
      }
      await sheet.getByRole("button", { name: t("notNow") }).click();
      await expect(sheet).toBeHidden();
      expect(await sender.headerBalance(), "Not now spends nothing").toBe(uiBefore);
      const tappedAt = Date.now();
      const call = await sender.choose(level as Level);
      // the card leaves Discover once the interest is sent, and stays out after a reload
      await expect(sender.page.getByText(recipient.name)).toHaveCount(0);
      await expect.poll(() => sender.headerBalance()).toBe(uiBefore - COST[level]);
      await verifySend({
        sender, recipient, level, call,
        uiBefore, uiAfter: await sender.headerBalance(), dailySpendBefore: spentSoFar,
        seqBefore, tappedAt, list: "discover", position: pos.index,
      });
      spentSoFar += COST[level];
    }
    // 1 + 3 + 5 = 9 spent, 1 left; the day's cap is 10
    expect(spentSoFar).toBe(9);
    expect(await account(sender.userId)).toMatchObject({ balance: 1, daily_spend: 9 });
  } finally {
    await Promise.all([sender, ...recipients].map((x) => x.close()));
  }
});

test("a send over the daily spend cap is refused: nothing spent, nothing stored, and only the refusal is recorded", async ({ browser }) => {
  const sender = await Tester.create(browser, { label: "Short" });
  const [a, b, c] = await Promise.all([0, 1, 2].map((i) => Tester.create(browser, { label: `Rc${i}` })));
  try {
    // spend 5 + 3 = 8, leaving 2
    for (const [rcpt, level] of [[a!, "strong"], [b!, "high"]] as const) {
      await sender.openInDiscover(rcpt.name);
      await sender.choose(level);
      await expect.poll(() => sender.headerBalance()).toBeGreaterThan(-1);
    }
    await expect.poll(() => sender.headerBalance()).toBe(2);
    expect(await account(sender.userId)).toMatchObject({ balance: 2, daily_spend: 8 });

    // Strong (5) with 2 left: 8 spent + 5 would pass the cap of 10, so the refusal is the cap, not "insufficient balance"
    expect(await sender.openInDiscover(c!.name)).toBe(true);
    const seqBefore = await maxSeq();
    const call = await sender.choose("strong");
    await expect(sender.page.getByText(t("notEnoughToday"))).toBeVisible();
    // displayed
    expect(await sender.headerBalance()).toBe(2);
    // backend
    expect(call.result).toMatchObject({ ok: false, code: 429, error: "daily_spend_cap" });
    // stored
    expect(await account(sender.userId)).toMatchObject({ balance: 2, daily_spend: 8 });
    expect(await q(`select 1 from interests where sender_id=$1 and recipient_id=$2`, [sender.userId, c!.userId])).toHaveLength(0);
    // analytics: a rejection and no spend, no interest_sent, nothing for the recipient
    const ev = await Events.since(seqBefore, [sender.userId, c!.userId]);
    const rej = ev.one("interest_rejected");
    expect(rej.props).toMatchObject({ reason: "daily_spend_cap", level: "strong", balance: 2, daily_spend: 8, user_id: sender.userId, profile_id: c!.userId });
    ev.none("tokens_spent");
    ev.none("interest_sent");
    ev.none("interest_received");
    // the cap also writes its own event (docs/09 section A)
    expect(ev.one("daily_spend_limit_reached").props).toMatchObject({ user_id: sender.userId, balance: 2, daily_spend: 8 });

    // a repeat of the same refused tap records a second, separate rejection (one per attempt) and still spends nothing
    const seq2 = await maxSeq();
    await sender.choose("strong");
    const ev2 = await Events.since(seq2, [sender.userId]);
    expect(ev2.count("interest_rejected")).toBe(1);
    expect(ev2.count("daily_spend_limit_reached")).toBe(1);
    ev2.none("tokens_spent");
    expect(await account(sender.userId)).toMatchObject({ balance: 2, daily_spend: 8 });

    // The cheap level still works with 2 left, and is accepted
    const call3 = await sender.choose("standard");
    expect(call3.result).toMatchObject({ ok: true, cost: 1, balance_after: 1, daily_spend_after: 9 });
  } finally {
    await Promise.all([sender, a!, b!, c!].map((x) => x.close()));
  }
});

test("You shows your own recent allocations: today's point is what you spent, and no one else sees it", async ({ browser }) => {
  const sender = await Tester.create(browser, { label: "Graph" });
  const [a, b] = await Promise.all([0, 1].map((i) => Tester.create(browser, { label: `Gr${i}` })));
  try {
    for (const [recipient, level] of [[a, "standard"], [b, "high"]] as const) {
      expect(await sender.openInDiscover(recipient!.name)).toBe(true);
      await sender.choose(level as Level);
    }
    await sender.tab("you", { fresh: true });
    const graph = sender.page.getByTestId("recent-allocations");
    await expect(graph.getByText(t("recentAllocTitle"), { exact: true })).toBeVisible();
    await expect(graph.getByText(t("recentAllocSub"), { exact: true })).toBeVisible();
    // 7 days, oldest first; today (last) is 1 + 3 = 4 and the six days before are 0
    await expect(graph.getByRole("img")).toHaveAttribute("aria-label", t("recentAllocAria", { values: "0, 0, 0, 0, 0, 0, 4" }));
    await expect(graph).not.toContainText(/spent/i);
    // The recipient's own graph shows nothing of the sender's spending.
    await a!.tab("you", { fresh: true });
    await expect(a!.page.getByTestId("recent-allocations").getByRole("img")).toHaveAttribute("aria-label", t("recentAllocAria", { values: "0, 0, 0, 0, 0, 0, 0" }));
  } finally {
    await Promise.all([sender, a, b].map((x) => x!.close()));
  }
});
