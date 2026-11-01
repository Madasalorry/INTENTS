/**
 * The events CSV (owner-only export). The dashboard figures are in intents-metrics.ts.
 */
import { accountTypeOf, isSyntheticEvent, subjectOfRow, syntheticMatchIds } from "./intents-events.ts";

export type DashboardEvent = {
  name: string;
  user_id: string | null;
  subject_id?: string | null;
  seq?: number | string | null;
  session_id?: string | null;
  account_type?: string | null;
  created_at: string | Date;
  props?: Record<string, unknown> | null;
};

/**
 * CSV of raw events. Props are already free of personal data (EVENTS.md). The last column,
 * `synthetic`, is true for test data (see `isSyntheticEvent`), so it can be filtered out. `seq` is
 * the exact event order, `session_id` the session, `account_type` real / demo / sample (filled in
 * from the user id for events written before migration 0020).
 */
export function eventsCsv(events: (DashboardEvent & { id: string })[]) {
  const cell = (value: unknown) => {
    let text = value == null ? "" : String(value);
    // Stop spreadsheet apps treating a cell as a formula.
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const matches = syntheticMatchIds(events);
  const lines = ["id,created_at,name,user_id,subject_id,props,synthetic,seq,session_id,account_type"];
  for (const row of events) {
    const created = row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at;
    const matchId = row.props?.match_id;
    const synthetic =
      isSyntheticEvent(row) || (typeof matchId === "string" && matches.has(matchId) && row.name !== "match_created");
    lines.push(
      [
        row.id,
        created,
        row.name,
        row.user_id,
        subjectOfRow(row),
        JSON.stringify(row.props ?? {}),
        synthetic ? "true" : "false",
        row.seq,
        row.session_id ?? row.props?.session_id,
        row.account_type ?? accountTypeOf(subjectOfRow(row)),
      ]
        .map(cell)
        .join(","),
    );
  }
  return `${lines.join("\n")}\n`;
}
