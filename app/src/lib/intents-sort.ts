/** Tie-break order for people with equal compatibility (docs/14_SCORE_LOGIC.md).
 *  Discover: the most recently updated profile first. Inbox: the newest interest first.
 *  The database driver can hand back a Date or a string, so compare the time, never the text. */

/** Milliseconds since the epoch. A missing or invalid value counts as the oldest possible. */
export function timeValue(value: unknown): number {
  if (value === null || value === undefined || value === "") return Number.NEGATIVE_INFINITY;
  const ms = value instanceof Date ? value.getTime() : new Date(String(value)).getTime();
  return Number.isNaN(ms) ? Number.NEGATIVE_INFINITY : ms;
}

/** Sort comparator: the newer time first. Equal, missing or invalid times compare as equal, so the
 *  (stable) sort keeps the order the query gave. */
export function newestFirst(a: unknown, b: unknown): number {
  const ta = timeValue(a);
  const tb = timeValue(b);
  if (ta === tb) return 0;
  return tb > ta ? 1 : -1;
}
