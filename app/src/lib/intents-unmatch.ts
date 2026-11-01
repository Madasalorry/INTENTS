type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

/** Closes the match and both interests. No refund. No notice. The pair cannot match again. */
export async function unmatchPair(query: Query, userId: string, matchId: string) {
  const rows = await query(
    `update matches set active = false, ended_at = now()
     where id = $1 and active and (user_a_id = $2 or user_b_id = $2)
     returning id, user_a_id, user_b_id`,
    [matchId, userId],
  );
  const row = rows[0];
  if (!row) return { ok: false as const, error: "not_in_active_match" };
  await query(
    `update interests set status = 'unmatched', updated_at = now()
     where status in ('pending', 'matched')
       and (
         (sender_id = $1 and recipient_id = $2)
         or (sender_id = $2 and recipient_id = $1)
       )`,
    [row.user_a_id, row.user_b_id],
  );
  return { ok: true as const, match_id: String(row.id), refunded: false, notified: false };
}
