/**
 * Tester aliases for exports (docs/demo/RETENTION.md, D8). The alias version of a CSV replaces each
 * tester's id (and the name shown next to it on the dashboard) with "Tester n", so a file can be
 * shared or kept without identifying anyone. The version with user ids stays owner-only.
 * Pure: it only rewrites text.
 */

/** Ids shorter than this are only replaced where they are a whole value, never inside other text. */
const SAFE_ANYWHERE = 12;

export function aliasMap(testers: { id: string; alias: string }[]): Map<string, string> {
  return new Map(testers.map((t) => [t.id, t.alias]));
}

/** Replaces every id in `text`. Longer ids are replaced anywhere (they sit inside "once" keys and seeded interest ids). */
export function aliasText(text: string, map: Map<string, string>): string {
  let out = text;
  for (const [id, alias] of map) {
    if (id.length >= SAFE_ANYWHERE) out = out.split(id).join(alias);
    else out = out.split(JSON.stringify(id)).join(JSON.stringify(alias));
  }
  return out;
}

type EventRow = { user_id: string | null; subject_id?: string | null; props?: Record<string, unknown> | null };

export function aliasEventRow<T extends EventRow>(row: T, map: Map<string, string>): T {
  return {
    ...row,
    user_id: row.user_id ? (map.get(row.user_id) ?? row.user_id) : row.user_id,
    subject_id: row.subject_id ? (map.get(row.subject_id) ?? row.subject_id) : row.subject_id,
    props: row.props ? (JSON.parse(aliasText(JSON.stringify(row.props), map)) as Record<string, unknown>) : row.props,
  };
}

/** Dashboard labels carry the display name next to the alias; an alias file carries neither id nor name. */
export function aliasLabel(text: string, testers: { id: string; alias: string; name: string }[]): string {
  let out = text;
  for (const t of testers) {
    out = out.split(`${t.name} · ${t.id}`).join(t.alias);
    out = out.split(`${t.alias} (${t.name})`).join(t.alias);
  }
  return aliasText(out, aliasMap(testers));
}
