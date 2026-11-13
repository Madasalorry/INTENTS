/**
 * Design Playground only: the order of the parts of a live screen, from the order the owner saved in
 * the playground. Import-free so tests can load it directly.
 *
 * A live screen has a few parts (for example Discover: the ring, the profile with its level picker,
 * and Previous / Next). Each part says which playground sections it stands for (`from`). The saved
 * order is read in the same forgiving way as the playground (unknown ids ignored, missing ones in
 * their default place), and a part is placed where the first of its sections sits. A part that stands
 * for no section (such as Previous / Next) always stays last.
 */
export type LiveSection = { id: string; from: readonly string[] };

export function liveOrder(
  sections: readonly LiveSection[],
  saved: readonly string[] | undefined,
): string[] {
  const defaults = sections.flatMap((s) => s.from);
  const known = new Set(defaults);
  const resolved: string[] = [];
  const seen = new Set<string>();
  for (const id of saved ?? []) {
    if (known.has(id) && !seen.has(id)) {
      seen.add(id);
      resolved.push(id);
    }
  }
  for (const id of defaults) if (!seen.has(id)) resolved.push(id);
  const rank = (s: LiveSection) =>
    s.from.length === 0
      ? Number.POSITIVE_INFINITY
      : Math.min(...s.from.map((id) => resolved.indexOf(id)));
  return sections
    .map((section, index) => ({ section, index, rank: rank(section) }))
    .sort((a, b) => (a.rank === b.rank ? a.index - b.index : a.rank - b.rank))
    .map((x) => x.section.id);
}
