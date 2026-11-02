/**
 * Helpers for the autonomous-profile journeys (docs/demo/AUTOPILOT.md). A bot's behaviour is data
 * (`profiles.autopilot`), so a journey sets exactly the behaviour it wants on one demo profile,
 * silences the rest for its duration, and restores them afterwards. Nothing in the app is changed.
 */
import type { Browser } from "@playwright/test";
import { BASE_URL, OWNER_EMAIL } from "./config.mjs";
import { parseCsv } from "./csv.ts";
import { q, type Row } from "./db.ts";
import { expectedDiscover } from "./oracle.ts";
import { Tester } from "./tester.ts";

export type Persona = {
  persona: string;
  initiate: number;
  levels: { standard: number; high: number; strong: number };
  reply: { match: number; dismiss: number };
  delayMinutes: [number, number];
};

export const persona = (over: Partial<Persona> = {}): Persona => ({
  persona: "e2e",
  initiate: 1,
  levels: { standard: 1, high: 0, strong: 0 },
  reply: { match: 0, dismiss: 0 },
  delayMinutes: [0, 0],
  ...over,
});

/** Switches every autonomous profile off and returns what to restore. */
export async function silenceBots() {
  const saved = await q(`select user_id, autopilot from profiles where autopilot is not null and is_sample`);
  await q(`update profiles set autopilot = null where is_sample and autopilot is not null`);
  return saved;
}
export async function restoreBots(saved: Row[]) {
  await q(`update profiles set autopilot = null where is_sample and user_id like 'demo-%'`);
  for (const r of saved) await q(`update profiles set autopilot = $2::jsonb where user_id = $1`, [r.user_id, JSON.stringify(r.autopilot)]);
}

export const setBot = (id: string, over: Partial<Persona> = {}) =>
  q(`update profiles set autopilot = $2::jsonb where user_id = $1`, [id, JSON.stringify(persona(over))]);

/** A fresh allowance for the bot (test database only), so a journey starts from a known balance. */
export const resetBot = (id: string, balance = 10, spend = 0) =>
  q(`update token_accounts set balance = $2, daily_spend = $3, day_key = to_char(now() at time zone 'utc','YYYY-MM-DD') where user_id = $1`, [id, balance, spend]);

/**
 * A demo profile the tester and the profile would see each other in Discover for (so it can open to them
 * and they can open to it), with a display name nobody else has, so the browser can pick the right card.
 */
export async function pickBot(testerId: string) {
  const candidates = await q(
    `select p.user_id, p.display_name from profiles p
     where p.is_sample and p.user_id like 'demo-%'
       and (select count(*) from profiles x where x.display_name = p.display_name) = 1
     order by p.user_id`,
  );
  for (const c of candidates) {
    const forBot = (await expectedDiscover(String(c.user_id))).list.some((x) => x.id === testerId);
    if (forBot) {
      const forTester = (await expectedDiscover(testerId)).list.some((x) => x.id === c.user_id);
      if (forTester) return { id: String(c.user_id), name: String(c.display_name) };
    }
  }
  throw new Error("No demo profile can see this tester and be seen by them; the scenario cannot be built.");
}

/** The daily sweep (the documented way for bots to catch up), not throttled. Returns what the autopilot did. */
export async function tick() {
  const res = await fetch(`${BASE_URL}/api/cron/expire`, { headers: { authorization: "Bearer e2e-cron-secret" } });
  if (res.status !== 200) throw new Error(`the daily job answered ${res.status}`);
  const body = (await res.json()) as { autopilot?: { opened: number; matched: number; dismissed: number } | null };
  return body.autopilot ?? { opened: 0, matched: 0, dismissed: 0 };
}

/** The owner's raw event export, including test data, from `afterSeq`. */
export async function exportedEvents(browser: Browser, afterSeq: number) {
  const owner = await Tester.create(browser, { label: "Owner", email: OWNER_EMAIL, onboard: false });
  try {
    const res = await owner.ctx.request.get(`${BASE_URL}/admin/analytics.csv?test=1`);
    if (res.status() !== 200) throw new Error(`the owner's export answered ${res.status()}`);
    return parseCsv(await res.text()).filter((r) => Number(r.seq) > afterSeq);
  } finally {
    await owner.close();
  }
}

const demo = (v: unknown) => typeof v === "string" && v.startsWith("demo-");
/**
 * Should this event be set apart as test data? What docs/demo/AUTOPILOT.md promises: the events a fictional profile
 * writes (spend, interest sent, interest received from it, expiry, refund, the match) and the conversation inside a
 * match with one. What a real tester does stays real, even when it is addressed to a fictional profile.
 * Recipient-side events performed BY a bot (`interest_reciprocated`, `interest_dismissed`) are not in that list;
 * see `botPerformedRecipientEvent` for how they are attributed.
 */
export function expectedSynthetic(e: Row, botMatchIds: Set<string> = new Set()) {
  const p = e.props ?? {};
  if (p.synthetic === true) return true;
  // The interest every new tester is given by sample-sam (id seed-...) is test data too.
  if (String(p.interest_id ?? "").startsWith("seed-") || String(p.original_interest_id ?? "").startsWith("seed-")) return true;
  if (demo(e.user_id)) return true;
  if (e.name === "interest_received" && demo(p.sender_id)) return true;
  if (e.name === "match_created" && (demo(p.user_a_id) || demo(p.user_b_id))) return true;
  if (["message_sent", "message_flagged", "unmatch"].includes(e.name) && botMatchIds.has(String(p.match_id))) return true;
  return false;
}

/** A recipient-side event whose recipient is a bot and whose `user_id` is therefore the real tester who sent the interest. */
export const botPerformedRecipientEvent = (e: Row) =>
  ["interest_reciprocated", "interest_dismissed", "interest_received", "interest_opened"].includes(e.name) && demo(e.props?.recipient_id) && !demo(e.user_id);
