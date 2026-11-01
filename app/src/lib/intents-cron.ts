/** Scheduled expiry. List/send paths still call expireDue too; this sweep makes refunds land on time. */

import { expireDue } from "./intents-allocate.ts";

type Row = Record<string, unknown>;
type Db = {
  query: (text: string, params?: unknown[]) => Promise<Row[]>;
  transaction<T>(fn: (tx: { query: (text: string, params?: unknown[]) => Promise<Row[]> }) => Promise<T>): Promise<T>;
};

export type ExpiryJobResult =
  | { ok: true; status: 200; expired: number; refunded_tokens: number }
  | { ok: false; status: 401 | 503; error: "unauthorized" | "cron_secret_unset" };

/**
 * Vercel Cron sends `Authorization: Bearer $CRON_SECRET`. No secret configured
 * means the job is off (503), never open to anyone. Safe to run concurrently or
 * repeatedly: expireDue claims each pending row with one UPDATE … RETURNING, so
 * a refund is paid once.
 */
export async function runExpiryJob(
  db: Db,
  authorization: string | null,
  secret: string | undefined,
  now = new Date(),
): Promise<ExpiryJobResult> {
  if (!secret) return { ok: false, status: 503, error: "cron_secret_unset" };
  if (authorization !== `Bearer ${secret}`) return { ok: false, status: 401, error: "unauthorized" };
  const expired = await expireDue(db, now);
  return {
    ok: true,
    status: 200,
    expired: expired.length,
    refunded_tokens: expired.reduce((sum, row) => sum + row.refunded, 0),
  };
}
