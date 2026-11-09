/**
 * The order of the draggable sections on a playground redesign screen. Pure on purpose (no imports),
 * so node's test runner can load it.
 *
 * A screen has a fixed list of section ids in its default order. The saved order may be missing
 * (nothing saved yet), stale (an id that no longer exists) or partial (a section added since it was
 * saved). `resolveOrder` always returns every current id exactly once: saved ones first, in the saved
 * order, then any new ones in their default order. So a saved design never breaks a screen.
 */

/** The storage key for one screen and one variation, for example "landing:A". */
export function sectionKey(screen: string, variation: string): string {
  return `${screen}:${variation}`;
}

export function resolveOrder(
  defaults: readonly string[],
  saved: readonly string[] | undefined,
): string[] {
  const known = new Set(defaults);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of saved ?? []) {
    if (!known.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  for (const id of defaults) if (!seen.has(id)) out.push(id);
  return out;
}

/** Move one id up (-1) or down (+1), stopping at the ends. Returns the same list when nothing moves. */
export function moveId(order: readonly string[], id: string, delta: -1 | 1): string[] {
  const from = order.indexOf(id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= order.length) return [...order];
  const next = [...order];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/** True when the order is the default one (so nothing needs saving). */
export function isDefaultOrder(defaults: readonly string[], order: readonly string[]): boolean {
  return defaults.length === order.length && defaults.every((id, i) => order[i] === id);
}
