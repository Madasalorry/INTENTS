/**
 * Repairs pairs left stuck by the old simultaneous-send race (docs/13: "Both send at the same moment ...
 * Treat as mutual. One match. Both spends stand"). Before the per-pair lock, two people sending to each
 * other at the same moment both succeeded: two opposite pending interests and no way to match. This turns
 * each such pair into the one match the doc describes. It never spends, refunds or deletes anything:
 * both spends stand, both interests become `matched`, the earlier sender is `user_a` (as when a reply
 * matches), and a `match_created` event marked `repaired` records it.
 *
 * Left alone: a pair that already has a match (one match per pair, ever), a pair with a block or a report
 * either way, and a pair where either person's profile is gone. Safe to run again: a repaired pair is no
 * longer pending, so it is not found a second time.
 */
import { isSyntheticInterestId, record } from "./intents-events.ts";

type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;
type Db = { query: Query; transaction<T>(fn: (tx: { query: Query }) => Promise<T>): Promise<T> };

export type RepairedPair = { match_id: string; user_a_id: string; user_b_id: string; level_a: string; level_b: string };

export async function findStuckPairs(query: Query) {
  return query(
    `select a.id as first_id, b.id as second_id, a.sender_id as user_a_id, a.recipient_id as user_b_id,
            a.level as level_a, b.level as level_b
     from interests a
     join interests b on b.sender_id = a.recipient_id and b.recipient_id = a.sender_id
     where a.status = 'pending' and b.status = 'pending'
       and (a.created_at, a.id) < (b.created_at, b.id)
       and exists (select 1 from profiles where user_id = a.sender_id)
       and exists (select 1 from profiles where user_id = a.recipient_id)
       and not exists (
         select 1 from matches m
         where (m.user_a_id = a.sender_id and m.user_b_id = a.recipient_id)
            or (m.user_a_id = a.recipient_id and m.user_b_id = a.sender_id))
       and not exists (
         select 1 from blocks k
         where (k.blocker_id = a.sender_id and k.blocked_id = a.recipient_id)
            or (k.blocker_id = a.recipient_id and k.blocked_id = a.sender_id))
       and not exists (
         select 1 from reports r
         where (r.reporter_id = a.sender_id and r.reported_id = a.recipient_id)
            or (r.reporter_id = a.recipient_id and r.reported_id = a.sender_id))
     order by a.created_at`,
  );
}

/** Repairs every stuck pair, one transaction per pair. Returns what it matched. */
export async function repairStuckPairs(db: Db): Promise<RepairedPair[]> {
  const pairs = await findStuckPairs(db.query);
  const repaired: RepairedPair[] = [];
  for (const pair of pairs) {
    const done = await db.transaction(async (tx) => {
      await tx.query(`select pg_advisory_xact_lock(hashtext($1))`, [[pair.user_a_id, pair.user_b_id].map(String).sort().join("|")]);
      // Claim both interests; if either is no longer pending (answered meanwhile) leave the pair alone.
      const claimed = await tx.query(
        `update interests set status = 'matched', updated_at = now()
         where id = any($1::text[]) and status = 'pending' returning id`,
        [[pair.first_id, pair.second_id]],
      );
      if (claimed.length !== 2) throw new Error("pair changed while repairing");
      const matchId = `match-${crypto.randomUUID()}`;
      const created = await tx.query(
        `insert into matches (id, user_a_id, user_b_id, level_a, level_b) values ($1, $2, $3, $4, $5)
         on conflict do nothing returning id`,
        [matchId, pair.user_a_id, pair.user_b_id, pair.level_a, pair.level_b],
      );
      if (created.length === 0) throw new Error("pair already has a match");
      const synthetic = isSyntheticInterestId(pair.first_id) || isSyntheticInterestId(pair.second_id) ? { synthetic: true } : {};
      await record(tx.query, "match_created", {
        match_id: matchId,
        user_a_id: pair.user_a_id,
        user_b_id: pair.user_b_id,
        level_a: pair.level_a,
        level_b: pair.level_b,
        repaired: true,
        ...synthetic,
      });
      return { match_id: matchId, user_a_id: String(pair.user_a_id), user_b_id: String(pair.user_b_id), level_a: String(pair.level_a), level_b: String(pair.level_b) };
    }).catch(() => null); // a pair that changed meanwhile is skipped; the next run looks again
    if (done) repaired.push(done);
  }
  if (repaired.length > 0) await record(db.query, "stuck_pairs_repaired", { pairs: repaired.length, match_ids: repaired.map((r) => r.match_id) });
  return repaired;
}
