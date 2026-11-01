import { unmatchPair } from "./intents-unmatch.ts";

type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

export async function blockPair(query: Query, blockerId: string, blockedId: string) {
  if (blockerId === blockedId) return { ok: false as const, code: 400, error: "cannot_block_self" };
  await query(
    `insert into blocks (blocker_id, blocked_id) values ($1, $2) on conflict do nothing`,
    [blockerId, blockedId],
  );
  const closed = await query(
    `update interests
     set status = 'blocked_closed', updated_at = now()
     where status = 'pending'
       and ((sender_id = $1 and recipient_id = $2) or (sender_id = $2 and recipient_id = $1))
     returning id, sender_id, recipient_id, level`,
    [blockerId, blockedId],
  );
  // Only matches that were still open are ended now; `ended` lets the caller record that.
  const ended = await query(
    `update matches set active = false, ended_at = now()
     where active and ((user_a_id = $1 and user_b_id = $2) or (user_a_id = $2 and user_b_id = $1))
     returning id`,
    [blockerId, blockedId],
  );
  return { ok: true as const, blocked: true, notified: false, refunded: false, closed, ended };
}

export const REPORT_REASONS = ["Spam", "Harassment", "Fake profile", "Other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export function isReportReason(value: string): value is ReportReason {
  return (REPORT_REASONS as readonly string[]).includes(value);
}

export async function fileReport(
  query: Query,
  reporterId: string,
  reportedId: string,
  reason: string,
  note = "",
  detail: { level?: string | null; messages?: { sender_id: string; body: string }[] } = {},
) {
  if (!isReportReason(reason)) return { ok: false as const, code: 400, error: "reason_required" };
  if (reporterId === reportedId) return { ok: false as const, code: 400, error: "cannot_report_self" };
  const id = `report-${crypto.randomUUID()}`;
  const context = JSON.stringify({
    note: note.trim().slice(0, 500),
    level: detail.level ?? null,
    messages: (detail.messages ?? []).slice(0, 8),
  });
  await query(
    `insert into reports (id, reporter_id, reported_id, reason, context) values ($1, $2, $3, $4, $5)`,
    [id, reporterId, reportedId, reason, context],
  );
  return { ok: true as const, report_id: id, notified: false };
}

/** Removes them for the reporter only. No refund. No notice. Their account is not blocked. */
export async function hideReported(query: Query, reporterId: string, reportedId: string) {
  const dismissed = await query(
    `update interests set status = 'dismissed', updated_at = now()
     where status = 'pending' and recipient_id = $1 and sender_id = $2
     returning id, sender_id, recipient_id, level`,
    [reporterId, reportedId],
  );
  await query(
    `insert into passes (user_id, passed_id) values ($1, $2) on conflict do nothing`,
    [reporterId, reportedId],
  );
  const openMatches = await query(
    `select id from matches
     where active and ((user_a_id = $1 and user_b_id = $2) or (user_a_id = $2 and user_b_id = $1))`,
    [reporterId, reportedId],
  );
  for (const match of openMatches) await unmatchPair(query, reporterId, String(match.id));
  return {
    refunded: false as const,
    notified: false as const,
    dismissed,
    unmatched: openMatches.map((match) => String(match.id)),
  };
}
