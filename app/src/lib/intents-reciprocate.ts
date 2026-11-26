/**
 * Express interest back (docs/13, state Incoming). The spend, the new interest, closing the
 * incoming interest, creating the match and the events are ONE transaction: either the pair is
 * matched and the tokens are spent, or nothing changed. Before, these were separate steps, so a
 * failure part-way could leave tokens spent, two opposite pending interests and no match.
 *
 * Costs, badges, the daily cap and "one match per pair, ever" are unchanged; this only decides
 * when the changes become permanent.
 */

import { AllocationAborted, allocateInterest, expireDue, isLevel, type InterestLevel } from "./intents-allocate.ts";
import { isSyntheticInterestId, record } from "./intents-events.ts";

type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;
type Db = {
  query: Query;
  transaction<T>(fn: (tx: { query: Query }) => Promise<T>): Promise<T>;
};

export type ReciprocateResult =
  | { ok: true; match_id: string; refunded: false }
  | { ok: false; code: number; error: string };

export async function reciprocateInterest(
  sql: Db,
  userId: string,
  interestId: string,
  levelRaw: string,
  now = new Date(),
  options: { position?: number; sessionId?: string; context?: Record<string, unknown>; impersonatedBy?: string } = {},
): Promise<ReciprocateResult> {
  if (!isLevel(levelRaw)) return { ok: false, code: 400, error: "unknown_level" };
  const incoming = await sql.query(
    `select id, sender_id, level from interests where id = $1 and recipient_id = $2 and status = 'pending'`,
    [interestId, userId],
  );
  const row = incoming[0];
  if (!row) return { ok: false, code: 404, error: "interest_not_found" };
  const senderId = String(row.sender_id);
  const theirLevel = String(row.level) as InterestLevel;
  const session = options.sessionId ? { session_id: options.sessionId } : {};
  const impersonated = options.impersonatedBy ? { impersonated_by: options.impersonatedBy } : {};
  const matchId = `match-${crypto.randomUUID()}`;

  const result = await allocateInterest(sql, userId, senderId, levelRaw, now, {
    allowIncoming: true,
    replyTo: interestId,
    list: "inbox",
    ...(options.position ? { position: options.position } : {}),
    ...(options.sessionId ? { sessionId: options.sessionId } : {}),
    ...(options.context ? { context: options.context } : {}),
    ...(options.impersonatedBy ? { impersonatedBy: options.impersonatedBy } : {}),
    settle: async (tx, spent) => {
      // Claim the incoming interest. If it was dismissed, blocked, expired or answered since it was
      // read, nothing is spent: the whole allocation is undone.
      const claimed = await tx.query(
        `update interests set status = 'matched', updated_at = now()
         where id = $1 and recipient_id = $2 and status = 'pending' returning id`,
        [interestId, userId],
      );
      if (claimed.length === 0) throw new AllocationAborted(409, "interest_not_pending");
      await tx.query(`update interests set status = 'matched', updated_at = now() where id = $1`, [spent.interest_id]);

      // One match per pair, ever (matches_one_per_pair). A pair that already has one is refused,
      // and the spend with it, instead of charging for a second match that cannot exist.
      const created = await tx.query(
        `insert into matches (id, user_a_id, user_b_id, level_a, level_b)
         values ($1, $2, $3, $4, $5)
         on conflict do nothing returning id`,
        [matchId, senderId, userId, theirLevel, levelRaw],
      );
      if (created.length === 0) throw new AllocationAborted(409, "already_matched");

      // These records must agree with the match, so they are written here, not best effort.
      await record(tx.query, "interest_reciprocated", {
        recipient_id: userId,
        sender_id: senderId,
        original_interest_id: interestId,
        reciprocal_level: levelRaw,
        reciprocal_cost: spent.cost,
        ...session,
        ...impersonated,
      });
      await record(tx.query, "match_created", {
        match_id: matchId,
        user_a_id: senderId,
        user_b_id: userId,
        level_a: theirLevel,
        level_b: levelRaw,
        ...(isSyntheticInterestId(interestId) ? { synthetic: true } : {}),
        ...session,
        ...impersonated,
      });
    },
  });
  if (!result.ok) return { ok: false, code: result.code, error: result.error };
  return { ok: true, match_id: matchId, refunded: false };
}

/**
 * FREE_RSVP (experimental branch): accept an incoming interest at zero cost. Nothing is spent, no
 * reply interest is created, `token_accounts` is not touched. The incoming interest is claimed and
 * the match is created in one transaction, guarded by `matches_one_per_pair` and a pair lock. The
 * sender already paid when sending; scarcity stays on approaches only. Both people's level on the
 * match is the level the sender chose (owner choice: mirror the sender's level).
 */
export async function acceptInterest(
  sql: Db,
  userId: string,
  interestId: string,
  now = new Date(),
  options: { position?: number; sessionId?: string; context?: Record<string, unknown>; impersonatedBy?: string } = {},
): Promise<ReciprocateResult> {
  await expireDue(sql, now);
  const incoming = await sql.query(
    `select id, sender_id, level from interests where id = $1 and recipient_id = $2 and status = 'pending'`,
    [interestId, userId],
  );
  const row = incoming[0];
  if (!row) return { ok: false, code: 404, error: "interest_not_found" };
  const senderId = String(row.sender_id);
  const level = String(row.level);
  if (!isLevel(level)) return { ok: false, code: 400, error: "unknown_level" };

  // Blocks and reports close the pair (same rule and neutral answer as the paid path).
  const closed = await sql.query(
    `select 1 from blocks
       where (blocker_id = $1 and blocked_id = $2) or (blocker_id = $2 and blocked_id = $1)
     union all
     select 1 from reports
       where (reporter_id = $1 and reported_id = $2) or (reporter_id = $2 and reported_id = $1)
     limit 1`,
    [userId, senderId],
  );
  if (closed.length > 0) return { ok: false, code: 409, error: "pair_unavailable" };

  const session = options.sessionId ? { session_id: options.sessionId } : {};
  const impersonated = options.impersonatedBy ? { impersonated_by: options.impersonatedBy } : {};
  const matchId = `match-${crypto.randomUUID()}`;
  try {
    await sql.transaction(async (tx) => {
      await tx.query(`select pg_advisory_xact_lock(hashtext($1))`, [[senderId, userId].sort().join("|")]);
      const claimed = await tx.query(
        `update interests set status = 'matched', updated_at = now()
         where id = $1 and recipient_id = $2 and status = 'pending' returning id`,
        [interestId, userId],
      );
      if (claimed.length === 0) throw new AllocationAborted(409, "interest_not_pending");
      const created = await tx.query(
        `insert into matches (id, user_a_id, user_b_id, level_a, level_b)
         values ($1, $2, $3, $4, $4)
         on conflict do nothing returning id`,
        [matchId, senderId, userId, level],
      );
      if (created.length === 0) throw new AllocationAborted(409, "already_matched");
      await record(tx.query, "interest_reciprocated", {
        recipient_id: userId,
        sender_id: senderId,
        original_interest_id: interestId,
        reciprocal_level: level,
        reciprocal_cost: 0,
        free_rsvp: true,
        ...session,
        ...impersonated,
      });
      await record(tx.query, "match_created", {
        match_id: matchId,
        user_a_id: senderId,
        user_b_id: userId,
        level_a: level,
        level_b: level,
        free_rsvp: true,
        ...(isSyntheticInterestId(interestId) ? { synthetic: true } : {}),
        ...session,
        ...impersonated,
      });
    });
  } catch (error) {
    if (error instanceof AllocationAborted) return { ok: false, code: error.code, error: error.message };
    throw error;
  }
  return { ok: true, match_id: matchId, refunded: false };
}
