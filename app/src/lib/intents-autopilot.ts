/**
 * Autonomous demo profiles (docs/demo/AUTOPILOT.md).
 *
 * A fictional `demo-*` profile with `profiles.autopilot` set can open interests to real testers and
 * answer interests they send. It is NOT a new mechanic and has no shortcuts: every action goes
 * through the same functions a person uses (`allocateInterest`, `acceptInterest` (Free_RSVP, free), the same
 * dismissal), so the 10-token daily cap, the hard UTC reset, the 1 / 3 / 5 costs, one pending
 * interest per pair, 409 rules, 7-day expiry with refund, "one match per pair, ever", blocks,
 * dismissals and the Discover / Inbox filters all apply to it exactly as to anyone else.
 *
 * What it adds is only the *decision* (who, whether, when, which level), and that is:
 *  - deterministic: a decision is a hash of (profile, other person, purpose), so running the tick
 *    any number of times, or two ticks at once, gives the same answer and never doubles an action;
 *  - bounded: a few actions per tick, at most MAX_OPEN_PER_TESTER pending opens per tester, one
 *    opening per pair ever;
 *  - quiet: it checks the allowance first, so a spent bot is skipped instead of writing a refusal
 *    event on every page load.
 *
 * Everything it does is by a `demo-*` account, so the existing synthetic tagging
 * (`isSyntheticEvent`) already keeps it out of the main analytics and in the labelled panel.
 * Runs on the tester's own requests (`getMe`, `listInbox`) and on the daily cron. On when
 * DEMO_MODE=true or DEMO_AUTOPILOT=on (owner decision 2026-11-26: production runs the bots without
 * DEMO_MODE, so the notice, god-mode and photo rules stay as they are); always off with
 * DEMO_AUTOPILOT=off. Bot accounts are `demo-*`, `sample-*` and `sim-*` (SIM-01), all tagged as
 * test data by `isSyntheticEvent`.
 */

import { allocateInterest, dayKey, LEVEL_COST, type InterestLevel } from "./intents-allocate.ts";
import { discoverRows, inboxRows } from "./intents-discover.ts";
import { record } from "./intents-events.ts";
import { genderCompatible, intentCompatible } from "./intents-profile.ts";
import { acceptInterest } from "./intents-reciprocate.ts";

type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;
type Db = {
  query: Query;
  transaction<T>(fn: (tx: { query: Query }) => Promise<T>): Promise<T>;
};

/** Most opening interests from autonomous profiles a tester can have pending at once. */
export const MAX_OPEN_PER_TESTER = 3;
/** Most actions in one tick, so a page load never waits on a long list. */
export const MAX_ACTIONS_PER_TICK = 6;
/** Most testers one sweep (the daily cron) looks at. */
export const MAX_TESTERS_PER_SWEEP = 200;

const LEVELS: InterestLevel[] = ["standard", "high", "strong"];
const MAX_DELAY_MINUTES = 7 * 24 * 60;

export type Autopilot = {
  persona: string;
  /** Chance (0 to 1) of opening to an eligible tester. 0 = never opens. */
  initiate: number;
  /** Relative weights for the level of an opening or a reply. */
  levels: Record<InterestLevel, number>;
  /** Chance of answering an interest with an interest back (match) or with a dismissal. The rest is silence. */
  reply: { match: number; dismiss: number };
  /** Minutes to wait before acting, between these two numbers. */
  delayMinutes: [number, number];
};

const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Reads a stored `autopilot` value. Anything malformed returns null, so that profile does nothing. */
export function parseAutopilot(raw: unknown): Autopilot | null {
  const value = typeof raw === "string" ? safeJson(raw) : raw;
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const levels = v.levels as Record<string, unknown> | undefined;
  const reply = v.reply as Record<string, unknown> | undefined;
  const delay = v.delayMinutes;
  if (typeof v.persona !== "string" || !isNumber(v.initiate) || v.initiate < 0 || v.initiate > 1) return null;
  if (!levels || !reply || !Array.isArray(delay) || delay.length !== 2) return null;
  const weights = LEVELS.map((level) => levels[level]);
  if (!weights.every((w) => isNumber(w) && w >= 0) || (weights as number[]).reduce((a, b) => a + b, 0) <= 0) return null;
  if (!isNumber(reply.match) || !isNumber(reply.dismiss)) return null;
  if (reply.match < 0 || reply.dismiss < 0 || reply.match + reply.dismiss > 1) return null;
  const [lo, hi] = delay;
  if (!isNumber(lo) || !isNumber(hi) || lo < 0 || hi < lo || hi > MAX_DELAY_MINUTES) return null;
  return {
    persona: v.persona,
    initiate: v.initiate,
    levels: { standard: weights[0] as number, high: weights[1] as number, strong: weights[2] as number },
    reply: { match: reply.match, dismiss: reply.dismiss },
    delayMinutes: [lo, hi],
  };
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * A number in [0, 1) that depends only on the parts given (FNV-1a). Same inputs, same number, on
 * every run and every server: this is what makes a tick safe to repeat.
 */
export function unit(...parts: string[]): number {
  let hash = 0x811c9dc5;
  for (const char of parts.join("␟")) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  // One more mix so near-identical inputs spread out.
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 0x2c1b3c6d) >>> 0;
  hash ^= hash >>> 12;
  hash = Math.imul(hash, 0x297a2d39) >>> 0;
  hash ^= hash >>> 15;
  return (hash >>> 0) / 4294967296;
}

/** Whole minutes between the two limits, decided by the parts. */
export function delayFor(bot: Autopilot, ...parts: string[]): number {
  const [lo, hi] = bot.delayMinutes;
  return lo + Math.floor(unit(...parts, "delay") * (hi - lo + 1));
}

/** The level a decision starts from. */
export function pickLevel(weights: Autopilot["levels"], u: number): InterestLevel {
  const total = LEVELS.reduce((sum, level) => sum + weights[level], 0);
  let edge = 0;
  for (const level of LEVELS) {
    edge += weights[level] / total;
    if (u < edge) return level;
  }
  return "standard";
}

/** What a profile does with an interest it receives. */
export function answerFor(bot: Autopilot, botId: string, interestId: string): "match" | "dismiss" | "none" {
  const u = unit(botId, interestId, "answer");
  if (u < bot.reply.match) return "match";
  if (u < bot.reply.match + bot.reply.dismiss) return "dismiss";
  return "none";
}

/** Does this profile open to this tester at all? Fixed for the pair. */
export function opensTo(bot: Autopilot, botId: string, testerId: string): boolean {
  return bot.initiate > 0 && unit(botId, testerId, "open") < bot.initiate;
}

/**
 * The autopilot runs on testing builds (DEMO_MODE=true) or where DEMO_AUTOPILOT=on, and
 * DEMO_AUTOPILOT=off always stops it, without a deploy of code.
 */
export function autopilotEnabled(env: { DEMO_MODE?: string; DEMO_AUTOPILOT?: string }) {
  const flag = env.DEMO_AUTOPILOT?.trim().toLowerCase();
  if (flag === "off") return false;
  return env.DEMO_MODE?.trim() === "true" || flag === "on";
}

export type TickResult = { opened: number; matched: number; dismissed: number };

// sim-* are AI-photo profiles (SIM-01); include them so bots never target them even if is_sample is wrong.
const NOT_REAL = `(user_id like 'demo-%' or user_id like 'sample-%' or user_id like 'sim-%')`;

/**
 * The level to use now: the wanted one, or the dearest one below it the allowance still covers.
 * Reads the account as the next spend will see it (a new UTC day is exactly 10, any surplus dropped).
 * Null when nothing is affordable, in which case the caller does nothing and writes nothing.
 */
async function affordableLevel(db: Db, botId: string, wanted: InterestLevel, now: Date): Promise<InterestLevel | null> {
  const account = (await db.query(`select balance, daily_spend, day_key from token_accounts where user_id = $1`, [botId]))[0];
  if (!account) return null;
  const fresh = String(account.day_key) !== dayKey(now);
  const balance = fresh ? 10 + Math.max(0, Number(account.balance) - 10) : Number(account.balance);
  const spent = fresh ? 0 : Number(account.daily_spend);
  for (let i = LEVELS.indexOf(wanted); i >= 0; i--) {
    const cost = LEVEL_COST[LEVELS[i]];
    if (cost <= balance && spent + cost <= 10) return LEVELS[i];
  }
  return null;
}

async function loadBots(db: Db) {
  const rows = await db.query(`select user_id, autopilot from profiles where autopilot is not null and is_sample`);
  const bots = new Map<string, Autopilot>();
  for (const row of rows) {
    const parsed = parseAutopilot(row.autopilot);
    if (parsed) bots.set(String(row.user_id), parsed);
  }
  return bots;
}

/**
 * One pass. With `testerId` it handles that person only (their requests); without, every tester
 * (the daily sweep). Safe to call as often as you like and from many places at once.
 */
export async function runAutopilot(db: Db, options: { testerId?: string; now?: Date } = {}): Promise<TickResult> {
  const now = options.now ?? new Date();
  const result: TickResult = { opened: 0, matched: 0, dismissed: 0 };
  const bots = await loadBots(db);
  if (bots.size === 0) return result;
  let budget = MAX_ACTIONS_PER_TICK;
  const botIds = [...bots.keys()];

  // 1. Answer interests that real testers sent to autonomous profiles.
  const waiting = await db.query(
    `select i.id, i.sender_id, i.recipient_id, i.level, i.created_at
     from interests i
     where i.status = 'pending' and i.recipient_id = any($1::text[])
       and i.sender_id not like 'demo-%' and i.sender_id not like 'sample-%'
       ${options.testerId ? "and i.sender_id = $2" : ""}
     order by i.created_at`,
    options.testerId ? [botIds, options.testerId] : [botIds],
  );
  // Only what the profile could see in its own Inbox (same filters as a person's).
  const visible = new Map<string, Set<string>>();
  for (const botId of new Set(waiting.map((row) => String(row.recipient_id)))) {
    const rows = await inboxRows(db as never, botId);
    visible.set(
      botId,
      new Set(rows.filter((row) => intentCompatible(row.viewer_intent, row.viewer_deal, row.intent, row.other_deal)).map((row) => row.interest_id)),
    );
  }
  for (const row of waiting) {
    if (budget <= 0) break;
    const id = String(row.id);
    const botId = String(row.recipient_id);
    const bot = bots.get(botId);
    if (!bot || !visible.get(botId)?.has(id)) continue;
    const answer = answerFor(bot, botId, id);
    if (answer === "none") continue;
    if (now.getTime() < new Date(String(row.created_at)).getTime() + delayFor(bot, botId, id) * 60_000) continue;

    if (answer === "dismiss") {
      const done = await db.query(
        `update interests set status = 'dismissed', updated_at = now()
         where id = $1 and recipient_id = $2 and status = 'pending' returning id`,
        [id, botId],
      );
      if (done.length === 0) continue;
      await record(db.query.bind(db), "interest_dismissed", { recipient_id: botId, interest_id: id, sender_id: row.sender_id, level: row.level });
      result.dismissed += 1;
      budget -= 1;
      continue;
    }

    // FREE_RSVP: a bot accepts for free through the same `acceptInterest` a person uses (no spend, no
    // allowance check, no reply level). Opening an interest still goes through `allocateInterest`.
    const matched = await acceptInterest(db, botId, id, now);
    if (matched.ok) {
      result.matched += 1;
      budget -= 1;
    }
  }

  // 2. Open interests to testers, for the profiles that open.
  const openers = botIds.filter((botId) => bots.get(botId)!.initiate > 0);
  if (openers.length === 0 || budget <= 0) return result;
  const testers = await db.query(
    `select user_id, created_at from profiles
     where not is_sample and not ${NOT_REAL}
       ${options.testerId ? "and user_id = $1" : ""}
     order by created_at desc limit ${options.testerId ? 1 : MAX_TESTERS_PER_SWEEP}`,
    options.testerId ? [options.testerId] : [],
  );
  for (const tester of testers) {
    if (budget <= 0) break;
    const testerId = String(tester.user_id);
    // Exactly the list the tester would get: same hard filters, intent window and show-me.
    const seen = (await discoverRows(db as never, testerId))
      .filter((row) => intentCompatible(row.viewer_intent, row.viewer_deal, row.intent, row.other_deal))
      .filter((row) => genderCompatible(row.viewer_show_me, row.viewer_gender, row.other_show_me, row.other_gender));
    const candidates = seen
      .map((row) => row.user_id)
      .filter((botId) => bots.get(botId) && openers.includes(botId) && opensTo(bots.get(botId)!, botId, testerId))
      .sort((a, b) => unit(a, testerId, "order") - unit(b, testerId, "order"));
    if (candidates.length === 0) continue;

    const open = Number(
      (await db.query(
        `select count(*)::int as n from interests where recipient_id = $1 and status = 'pending' and sender_id = any($2::text[])`,
        [testerId, botIds],
      ))[0]?.n ?? 0,
    );
    let room = MAX_OPEN_PER_TESTER - open;
    const joined = new Date(String(tester.created_at)).getTime();
    for (const botId of candidates) {
      if (room <= 0 || budget <= 0) break;
      const bot = bots.get(botId)!;
      if (now.getTime() < joined + delayFor(bot, botId, testerId) * 60_000) continue;
      // One opening per pair, ever: never again after it was answered, expired or dismissed.
      const before = await db.query(`select 1 from interests where sender_id = $1 and recipient_id = $2 limit 1`, [botId, testerId]);
      if (before.length > 0) continue;
      const level = await affordableLevel(db, botId, pickLevel(bot.levels, unit(botId, testerId, "open-level")), now);
      if (!level) continue;
      const sent = await allocateInterest(db, botId, testerId, level, now);
      if (sent.ok) {
        result.opened += 1;
        room -= 1;
        budget -= 1;
      }
    }
  }
  return result;
}
