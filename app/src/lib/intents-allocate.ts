/** Locked token rules. No product numbers live anywhere else. */

import { isSyntheticInterestId, record, track } from "./intents-events.ts";

export const LEVEL_COST = { standard: 1, high: 3, strong: 5 } as const;
export const LEVEL_BADGE = {
  standard: "Interested",
  high: "Highly interested",
  strong: "Strong interest",
} as const;
export const LEVEL_BOOST = { standard: 0, high: 5, strong: 7 } as const;

export type InterestLevel = keyof typeof LEVEL_COST;

export function isLevel(value: string): value is InterestLevel {
  return value === "standard" || value === "high" || value === "strong";
}

export type AllocateResult =
  | {
      ok: true;
      code: 201;
      interest_id: string;
      recipient_id: string;
      level: InterestLevel;
      cost: number;
      balance_after: number;
      daily_spend_after: number;
      expires_at: string;
    }
  | { ok: false; code: number; error: string };

type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

type Tx = { query: Query };

type Db = {
  query: Query;
  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
};

/**
 * Calendar day stored on token_accounts.day_key.
 * Always UTC `YYYY-MM-DD` — never the server's local timezone.
 * The daily-reset job keys off this exact string.
 */
export function dayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * The hard UTC daily reset for one account: on a new UTC day the balance becomes 10 (any refund
 * surplus above 10 is kept) and daily_spend returns to 0. One conditional UPDATE, so it is safe to
 * call from anywhere, any number of times and concurrently: only the call that actually changes
 * the day writes the `tokens_granted` event. Committed on its own, so a later reject keeps the
 * grant. Called before every spend and when the app reads the balance, so the balance shown is
 * the balance that can be spent. Returns true when it rolled the day.
 */
export async function rollDay(query: Query, userId: string, now = new Date()): Promise<boolean> {
  const granted = await query(
    `update token_accounts
     set balance = 10 + greatest(0, balance - 10),
         daily_spend = 0,
         day_key = $2
     where user_id = $1 and day_key is distinct from $2
     returning balance`,
    [userId, dayKey(now)],
  );
  if (granted.length === 0) return false;
  await record(query, "tokens_granted", {
    user_id: userId,
    amount: 10,
    balance_after: Number(granted[0]?.balance ?? 0),
  });
  return true;
}

/**
 * Pending past expires_at becomes expired. Refunds cost once. daily_spend stays put.
 *
 * Each batch is one transaction: the status change, every refund and the two events per interest
 * commit together or not at all. A failure part-way (a dropped connection, a timeout) rolls the
 * lot back, the interests stay pending, and the next call tries again, so a refund can no longer
 * be lost behind an interest that already reads "expired". Concurrent calls are safe: the claim is
 * an UPDATE … RETURNING, so a row is claimed by one caller; the others wait for its lock and then
 * find it expired. The refund is added to the balance in the database (`balance + cost`), and the
 * "before" value is the balance that statement returns minus the refund, not a separate read.
 *
 * Needs a database handle that can open a transaction (not a bare query function), so the
 * non-atomic version cannot be used by accident.
 */
export async function expireDue(db: Db, now = new Date()) {
  const stamp = now.toISOString();
  // Runs on most requests and almost always finds nothing: look before opening a transaction.
  const waiting = await db.query(`select 1 from interests where status = 'pending' and expires_at < $1 limit 1`, [stamp]);
  if (waiting.length === 0) return [];

  return db.transaction(async (tx) => {
    // Only interests whose sender has a token account are claimed, so a refund can never be skipped.
    const due = await tx.query(
      `update interests i
       set status = 'expired', updated_at = now()
       where i.status = 'pending' and i.expires_at < $1
         and exists (select 1 from token_accounts t where t.user_id = i.sender_id)
       returning i.id, i.sender_id, i.recipient_id, i.level, i.cost, i.created_at`,
      [stamp],
    );
    const results: { id: string; senderId: string; refunded: number }[] = [];
    for (const row of due) {
      const cost = Number(row.cost);
      const refunded = await tx.query(
        `update token_accounts set balance = balance + $2 where user_id = $1 returning balance`,
        [String(row.sender_id), cost],
      );
      const balanceAfter = Number(refunded[0]?.balance ?? 0);
      const daysAlive = Math.max(
        0,
        Math.round((now.getTime() - new Date(String(row.created_at)).getTime()) / 86_400_000),
      );
      // The seeded sample-sam interest (saveProfile) is test data: tagged, still refunded as before.
      const synthetic = isSyntheticInterestId(row.id) ? { synthetic: true } : {};
      await record(tx.query, "interest_expired", {
        interest_id: row.id,
        user_id: row.sender_id,
        profile_id: row.recipient_id,
        level: row.level,
        days_alive: daysAlive,
        ...synthetic,
      });
      await record(tx.query, "tokens_refunded", {
        user_id: row.sender_id,
        interest_id: row.id,
        profile_id: row.recipient_id,
        level: row.level,
        amount_refunded: cost,
        balance_before: balanceAfter - cost,
        balance_after: balanceAfter,
        reason: "expired",
        ...synthetic,
      });
      results.push({ id: String(row.id), senderId: String(row.sender_id), refunded: cost });
    }
    return results;
  });
}

/**
 * Thrown from a `settle` step to undo the whole allocation (the spend, the new interest and its
 * events) and answer with `code` and `error`, instead of leaving a half-finished change.
 */
export class AllocationAborted extends Error {
  code: number;
  reason: string;
  constructor(code: number, reason: string) {
    super(reason);
    this.name = "AllocationAborted";
    this.code = code;
    this.reason = reason;
  }
}

export async function allocateInterest(
  sql: Db,
  senderId: string,
  recipientId: string,
  levelRaw: string,
  now = new Date(),
  options: {
    /** Answering an interest they sent (reciprocate): the incoming interest is expected. */
    allowIncoming?: boolean;
    /** Reciprocate: the interest this one answers. Its events are marked `reciprocal`. */
    replyTo?: string;
    /** D6: where in the list the profile was, and which list. Recorded on interest_sent. */
    position?: number;
    list?: "discover" | "inbox";
    /** The caller's session id, recorded on the events. */
    sessionId?: string;
    /**
     * Owner "act as" (god-mode, testing only): the owner's real id. When set, every event this
     * allocation records carries `impersonated_by`, so simulated activity can be set apart from real
     * tester data. The rules, costs and constraints are unchanged (no bypass).
     */
    impersonatedBy?: string;
    /** Measurement context for the candidate (intents-context.ts). Recorded on interest_sent only. */
    context?: Record<string, unknown>;
    /**
     * Extra work that must succeed or fail together with the spend (reciprocate: close the
     * incoming interest and create the match). It runs inside the same transaction, after the
     * interest and its events are written. If it throws, nothing from this allocation is kept;
     * throw `AllocationAborted` to choose the answer.
     */
    settle?: (tx: Tx, spent: { interest_id: string; cost: number; level: InterestLevel }) => Promise<void>;
  } = {},
): Promise<AllocateResult> {
  if (!isLevel(levelRaw)) return { ok: false, code: 400, error: "unknown_level" };
  if (senderId === recipientId) return { ok: false, code: 400, error: "cannot_interest_self" };

  await expireDue(sql, now);

  const people = await sql.query(
    `select user_id from profiles where user_id = $1 or user_id = $2`,
    [senderId, recipientId],
  );
  const ids = new Set(people.map((row) => String(row.user_id)));
  if (!ids.has(senderId)) return { ok: false, code: 404, error: "sender_not_found" };
  if (!ids.has(recipientId)) return { ok: false, code: 400, error: "invalid_recipient" };

  // The UTC daily reset first, so every figure below (and on a refused attempt) is today's.
  await rollDay(sql.query.bind(sql), senderId, now);

  const reply = options.replyTo ? { reciprocal: true, original_interest_id: options.replyTo } : {};
  const session = options.sessionId ? { session_id: options.sessionId } : {};
  const impersonated = options.impersonatedBy ? { impersonated_by: options.impersonatedBy } : {};
  const where = {
    ...(options.position ? { position: options.position } : {}),
    ...(options.list ? { list: options.list } : {}),
  };

  // A refused attempt leaves a record of why (measurement spec, 2.3). Best effort: it never
  // changes the answer. Inside the spend transaction the same record is written with `record`.
  const refusal = (error: string, account?: Row) => ({
    user_id: senderId,
    profile_id: recipientId,
    level: levelRaw,
    reason: error,
    ...(account ? { balance: Number(account.balance), daily_spend: Number(account.daily_spend) } : {}),
    ...where,
    ...reply,
    ...session,
    ...impersonated,
  });
  // `shown` is what the caller is told, when it must differ from the reason recorded for the owner.
  const refuse = async (code: number, error: string, shown = error) => {
    const account = (await sql.query(`select balance, daily_spend from token_accounts where user_id = $1`, [senderId]))[0];
    await track(sql.query.bind(sql), "interest_rejected", refusal(error, account));
    return { ok: false as const, code, error: shown };
  };

  const pending = await sql.query(
    `select id from interests
     where sender_id = $1 and recipient_id = $2 and status = 'pending'`,
    [senderId, recipientId],
  );
  if (pending.length > 0) return refuse(409, "active_interest_exists");

  // DISC-01, D1: someone who already sent you an interest is answered with "express interest back"
  // (docs/13, state Incoming), not with a second interest the other way. That would leave two
  // pending interests and no match.
  if (!options.allowIncoming) {
    const incoming = await sql.query(
      `select id from interests
       where sender_id = $2 and recipient_id = $1 and status = 'pending'`,
      [senderId, recipientId],
    );
    if (incoming.length > 0) return refuse(409, "incoming_interest_exists");
  }

  // One match per pair, ever (migration 0013). A matched pair has no pending
  // interest left, so without this check a fresh interest + reciprocate would
  // try to create a second match.
  const matched = await sql.query(
    `select active from matches
     where (user_a_id = $1 and user_b_id = $2) or (user_a_id = $2 and user_b_id = $1)`,
    [senderId, recipientId],
  );
  if (matched.some((row) => row.active === false)) {
    return refuse(409, "unmatched_pair");
  }
  if (matched.length > 0) return refuse(409, "already_matched");

  // A dismissal closes the pair for good, whoever dismissed (owner decision 2026-11-01, docs/13).
  // The UI never offers them to each other (Discover hides the pair), so this only stops a direct
  // API call. The caller is told "pair_unavailable", not that a dismissal happened (dismiss is
  // quiet); the owner's dashboard sees the real reason, "pair_dismissed". Skipped when answering
  // an interest they sent (reciprocate): that interest is open in the Inbox and is allowed.
  if (!options.allowIncoming) {
    const dismissed = await sql.query(
      `select 1 from interests
       where status = 'dismissed'
         and ((sender_id = $1 and recipient_id = $2) or (sender_id = $2 and recipient_id = $1))
       limit 1`,
      [senderId, recipientId],
    );
    if (dismissed.length > 0) return refuse(409, "pair_dismissed", "pair_unavailable");
  }

  // A block closes the pair, and a report uses the same removal (docs/13 "Block and report"): no
  // profile, no interest, no chat, in either direction. The UI never offers the pair (Discover and the
  // Inbox hide it), so this stops a direct API call or a stale screen from spending tokens on an
  // interest nobody can see. Neutral answer; the owner's dashboard sees "pair_blocked". Applies to a
  // reply too: blocking closes the pending interest, so there is nothing left to answer.
  const closed = await sql.query(
    `select 1 from blocks
       where (blocker_id = $1 and blocked_id = $2) or (blocker_id = $2 and blocked_id = $1)
     union all
     select 1 from reports
       where (reporter_id = $1 and reported_id = $2) or (reporter_id = $2 and reported_id = $1)
     limit 1`,
    [senderId, recipientId],
  );
  if (closed.length > 0) return refuse(409, "pair_blocked", "pair_unavailable");

  const today = dayKey(now);
  const cost = LEVEL_COST[levelRaw];

  const id = `int-${crypto.randomUUID()}`;
  const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

  try {
    const spent = await sql.transaction(async (tx) => {
      // Two people sending to each other at the same moment must not both succeed. The checks above ran
      // before this transaction, so both could pass them. One lock per pair (the same key whichever way
      // round), held until commit, lets the first finish; the second then looks again and finds the
      // first one's pending interest, and gets the same 409 as if it had arrived a moment later.
      await tx.query(`select pg_advisory_xact_lock(hashtext($1))`, [[senderId, recipientId].sort().join("|")]);
      if (!options.allowIncoming) {
        const incomingNow = await tx.query(
          `select 1 from interests where sender_id = $2 and recipient_id = $1 and status = 'pending' limit 1`,
          [senderId, recipientId],
        );
        if (incomingNow.length > 0) {
          const account = (await tx.query(`select balance, daily_spend from token_accounts where user_id = $1`, [senderId]))[0];
          await record(tx.query.bind(tx), "interest_rejected", refusal("incoming_interest_exists", account));
          return { ok: false as const, code: 409, error: "incoming_interest_exists" };
        }
      }
      // One atomic deduction. No select-then-update. 0 rows means the spend did not happen.
      const rows = await tx.query(
        `update token_accounts
         set balance = balance - $2,
             daily_spend = daily_spend + $2
         where user_id = $1
           and day_key = $3
           and balance >= $2
           and daily_spend + $2 <= 10
         returning balance, daily_spend`,
        [senderId, cost, today],
      );
      const row = rows[0];
      if (!row) {
        const why = await tx.query(
          `select balance, daily_spend from token_accounts where user_id = $1`,
          [senderId],
        );
        const account = why[0];
        if (!account) return { ok: false as const, code: 404, error: "sender_not_found" };
        const balance = Number(account.balance);
        const dailySpend = Number(account.daily_spend);
        if (dailySpend + cost > 10) {
          await record(tx.query.bind(tx), "daily_spend_limit_reached", {
            user_id: senderId,
            balance,
            daily_spend: dailySpend,
            ...session,
          });
          await record(tx.query.bind(tx), "interest_rejected", refusal("daily_spend_cap", account));
          return { ok: false as const, code: 429, error: "daily_spend_cap" };
        }
        await record(tx.query.bind(tx), "interest_rejected", refusal("insufficient_balance", account));
        return { ok: false as const, code: 402, error: "insufficient_balance" };
      }

      await tx.query(
        `insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at)
         values ($1, $2, $3, $4, $5, 'pending', $6)`,
        [id, senderId, recipientId, levelRaw, cost, expires],
      );
      const balanceAfter = Number(row.balance);
      const dailySpendAfter = Number(row.daily_spend);
      await record(tx.query.bind(tx), "tokens_spent", {
        user_id: senderId,
        interest_id: id,
        profile_id: recipientId,
        level: cost,
        cost,
        balance_before: balanceAfter + cost,
        balance_after: balanceAfter,
        daily_spend_before: dailySpendAfter - cost,
        daily_spend_after: dailySpendAfter,
        ...reply,
        ...session,
        ...impersonated,
      });
      await record(tx.query.bind(tx), "interest_sent", {
        user_id: senderId,
        interest_id: id,
        profile_id: recipientId,
        level: levelRaw,
        cost,
        ...where,
        ...(options.context ?? {}),
        ...reply,
        ...session,
        ...impersonated,
      });
      await record(tx.query.bind(tx), "interest_received", {
        recipient_id: recipientId,
        sender_id: senderId,
        interest_id: id,
        level: levelRaw,
        badge_shown: LEVEL_BADGE[levelRaw],
        ...reply,
        ...session,
        ...impersonated,
      });
      if (options.settle) await options.settle(tx, { interest_id: id, cost, level: levelRaw });
      return {
        ok: true as const,
        balance_after: balanceAfter,
        daily_spend_after: dailySpendAfter,
      };
    });
    if (!spent.ok) return spent;
    return {
      ok: true,
      code: 201,
      interest_id: id,
      recipient_id: recipientId,
      level: levelRaw,
      cost,
      balance_after: spent.balance_after,
      daily_spend_after: spent.daily_spend_after,
      expires_at: expires,
    };
  } catch (error) {
    // The transaction has been rolled back: no spend, no interest, no events from this attempt.
    if (error instanceof AllocationAborted) return refuse(error.code, error.reason);
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("interests_one_pending") || message.includes("unique")) {
      return refuse(409, "active_interest_exists");
    }
    throw error;
  }
}
