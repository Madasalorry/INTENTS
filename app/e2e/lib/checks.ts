/**
 * Five-way comparison for a send: what the user did, what the screen showed, what the backend
 * answered, what is stored, and what analytics recorded. Uses soft assertions, so one run reports
 * every disagreement instead of stopping at the first.
 */
import { expect, test } from "@playwright/test";
import { BADGE, COST, DAILY_SPEND_CAP, EXPIRY_DAYS, type LevelName } from "./rules.ts";
import { q } from "./db.ts";
import { account, Events, interestRow, ms } from "./events.ts";
import type { BackendCall, Tester } from "./tester.ts";

/** A thing worth reporting that is not a failed expectation (shown in the report's observations). */
export function observe(kind: "analytics" | "database" | "ui", description: string) {
  test.info().annotations.push({ type: `observation:${kind}`, description });
}

export type SendSpec = {
  sender: Tester;
  recipient: Tester;
  level: LevelName;
  call: BackendCall;
  /** Header balance on the sender's screen before and after. */
  uiBefore: number;
  uiAfter: number;
  dailySpendBefore: number;
  /** Event sequence number from before the action; epoch ms just before the tap. */
  seqBefore: number;
  tappedAt: number;
  list?: "discover" | "inbox";
  position?: number;
  reciprocal?: { originalInterestId: string };
  /** What the recipient is: a real tester (default) or a fictional demo profile. Decides the account type of recipient-side events. */
  recipientType?: "real" | "demo";
};

export async function verifySend(s: SendSpec) {
  const cost = COST[s.level];
  const who = `${s.sender.name}->${s.recipient.name} ${s.level}`;
  const { call } = s;

  // 2. Displayed
  expect.soft(s.uiAfter, `${who}: header balance after`).toBe(s.uiBefore - cost);

  // 3. Backend. A reply answers with the match instead of the interest.
  expect.soft(call.status, `${who}: HTTP status`).toBe(200);
  const r = call.result ?? {};
  expect.soft(r.ok, `${who}: server answered ok`).toBe(true);
  let interestId: string;
  if (s.reciprocal) {
    expect.soft([typeof r.match_id, r.refunded], `${who}: reply answered with a match and no refund`).toEqual(["string", false]);
    interestId = String((await q(`select id from interests where sender_id=$1 and recipient_id=$2 order by created_at desc limit 1`, [s.sender.userId, s.recipient.userId]))[0]?.id);
  } else {
    expect.soft(r.code, `${who}: server code`).toBe(201);
    expect.soft(r.cost, `${who}: server cost`).toBe(cost);
    expect.soft(r.level, `${who}: server level`).toBe(s.level);
    expect.soft(r.balance_after, `${who}: server balance_after`).toBe(s.uiBefore - cost);
    expect.soft(r.daily_spend_after, `${who}: server daily_spend_after`).toBe(s.dailySpendBefore + cost);
    interestId = r.interest_id;
    expect.soft(typeof interestId, `${who}: interest id returned`).toBe("string");
  }

  // 4. Stored
  const row = await interestRow(interestId);
  expect.soft(row, `${who}: interests row exists`).toBeTruthy();
  if (row) {
    expect.soft([row.sender_id, row.recipient_id], `${who}: row parties`).toEqual([s.sender.userId, s.recipient.userId]);
    expect.soft([row.level, Number(row.cost), row.status], `${who}: row level/cost/status`).toEqual([s.level, cost, s.reciprocal ? "matched" : "pending"]);
    const days = (ms(row.expires_at) - ms(row.created_at)) / 86_400_000;
    expect.soft(Math.abs(days - EXPIRY_DAYS), `${who}: expiry is 7 days after creation (got ${days.toFixed(3)})`).toBeLessThan(0.01);
  }
  const acct = await account(s.sender.userId);
  expect.soft(acct?.balance, `${who}: stored balance`).toBe(s.uiBefore - cost);
  expect.soft(acct?.daily_spend, `${who}: stored daily_spend`).toBe(s.dailySpendBefore + cost);
  expect.soft(acct!.daily_spend, `${who}: daily spend within cap`).toBeLessThanOrEqual(DAILY_SPEND_CAP);

  // 5. Analytics
  const ev = await Events.since(s.seqBefore, [s.sender.userId, s.recipient.userId]);
  const mine = (e: any) => e.props?.interest_id === interestId;
  const spent = ev.one("tokens_spent", mine, `${who}`);
  const sent = ev.one("interest_sent", mine, `${who}`);
  const received = ev.one("interest_received", mine, `${who}`);
  // A reply (reciprocate) never opens the choice sheet: the app does not call noteChoiceOpened for it.
  const opened = s.reciprocal ? undefined : ev.one("interest_choice_opened", (e) => e.props?.user_id === s.sender.userId && e.props?.profile_id === s.recipient.userId, `${who}`);

  // values
  expect.soft(spent.user_id, `${who}: tokens_spent user`).toBe(s.sender.userId);
  expect.soft(spent.props.profile_id, `${who}: tokens_spent profile`).toBe(s.recipient.userId);
  expect.soft([spent.props.cost, spent.props.level], `${who}: tokens_spent cost and level (level is the cost, 1/3/5)`).toEqual([cost, cost]);
  expect.soft([spent.props.balance_before, spent.props.balance_after], `${who}: tokens_spent balances`).toEqual([s.uiBefore, s.uiBefore - cost]);
  expect.soft([spent.props.daily_spend_before, spent.props.daily_spend_after], `${who}: tokens_spent daily spend`).toEqual([s.dailySpendBefore, s.dailySpendBefore + cost]);
  expect.soft([sent.user_id, sent.props.profile_id, sent.props.level, sent.props.cost], `${who}: interest_sent fields`).toEqual([s.sender.userId, s.recipient.userId, s.level, cost]);
  if (s.list) expect.soft([sent.props.list, sent.props.position], `${who}: interest_sent list and position`).toEqual([s.list, s.position]);
  expect.soft([received.subject_id, received.props.recipient_id, received.props.sender_id], `${who}: interest_received parties`).toEqual([s.recipient.userId, s.recipient.userId, s.sender.userId]);
  expect.soft([received.props.level, received.props.badge_shown], `${who}: interest_received badge`).toEqual([s.level, BADGE[s.level]]);
  if (opened) {
    expect.soft(opened.props.balance, `${who}: choice_opened balance is the pre-spend balance`).toBe(s.uiBefore);
    expect.soft(opened.props.daily_spend_remaining, `${who}: choice_opened remaining`).toBe(DAILY_SPEND_CAP - s.dailySpendBefore);
  }
  if (s.reciprocal) {
    for (const e of [spent, sent, received]) {
      expect.soft([e.props.reciprocal, e.props.original_interest_id], `${who}: ${e.name} marked reciprocal`).toEqual([true, s.reciprocal.originalInterestId]);
    }
  }

  // The recipient must never be sent the cost or the balance.
  for (const e of [received]) {
    const text = JSON.stringify(e.props);
    expect.soft(/balance|"cost"/.test(text), `${who}: interest_received must not carry cost or balance`).toBe(false);
  }

  // attribution: the sender's events carry the sender's session
  for (const e of [spent, sent, received, ...(opened ? [opened] : [])]) {
    expect.soft(e.session_id, `${who}: ${e.name} session is the sender's session`).toBe(s.sender.sessionId);
    expect.soft(e.account_type, `${who}: ${e.name} account type`).toBe(e.name === "interest_received" ? (s.recipientType ?? "real") : "real");
  }
  expect.soft(spent.subject_id, `${who}: tokens_spent subject`).toBe(s.sender.userId);

  // order and time
  const ordered = [...(opened ? [opened] : []), spent, sent, received].map((e) => Number(e.seq));
  expect.soft(ordered, `${who}: events are in order choice_opened < spent < sent < received`).toEqual([...ordered].sort((a, b) => a - b));
  for (const e of [spent, sent, received]) {
    const created = ms(e.created_at);
    expect.soft(created, `${who}: ${e.name} not before the tap`).toBeGreaterThanOrEqual(s.tappedAt - 2000);
    expect.soft(created, `${who}: ${e.name} not in the future`).toBeLessThanOrEqual(Date.now() + 2000);
    expect.soft(Math.abs(ms(e.props.timestamp) - created), `${who}: ${e.name} props.timestamp matches created_at`).toBeLessThan(2000);
  }

  // not synthetic: a real sender to a real recipient, not a seed- interest
  expect.soft(interestId.startsWith("seed-"), `${who}: not a seed interest`).toBe(false);
  expect.soft(spent.props.synthetic, `${who}: not tagged synthetic`).toBeUndefined();

  return { interestId, events: ev };
}
