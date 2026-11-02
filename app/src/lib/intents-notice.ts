/**
 * The privacy notice and terms, and the recorded agreement (docs/demo/RETENTION.md, D11).
 *
 * A person must accept the current notice before a profile is created (`saveProfile` refuses
 * otherwise) and before the app is used. The acceptance is recorded per version: change
 * NOTICE_VERSION when the wording changes and everyone is asked again.
 *
 * The wording is a PLACEHOLDER (Lorem ipsum, 100 words). The final privacy notice and T&C are
 * supplied by the owner, not written here (pin FINAL-LEGAL-01 in CLAUDE.md). "placeholder" in the
 * version marks every record made against it; replace it with the final version name.
 */

export const NOTICE_VERSION = "2026-11-02-placeholder";

type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

export async function noticeAccepted(query: Query, userId: string, version = NOTICE_VERSION): Promise<boolean> {
  const rows = await query(`select 1 from consents where user_id = $1 and version = $2`, [userId, version]);
  return rows.length > 0;
}

/** Records the acceptance. Safe to repeat; returns true only the first time. */
export async function acceptNotice(query: Query, userId: string, version = NOTICE_VERSION): Promise<boolean> {
  const rows = await query(
    `insert into consents (user_id, version) values ($1, $2) on conflict do nothing returning user_id`,
    [userId, version],
  );
  return rows.length > 0;
}
