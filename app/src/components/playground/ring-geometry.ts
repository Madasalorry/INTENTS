/** Shared motion and ring geometry for the playground mockups. */
export const spring = { type: "spring", stiffness: 260, damping: 28 } as const;

export const CX = 130;

function polar(r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return [CX + r * Math.sin(rad), CX - r * Math.cos(rad)] as const;
}

/** An arc from one angle to another. `sweep` 1 runs clockwise, 0 counter-clockwise. */
export function arc(r: number, from: number, to: number, sweep: 0 | 1 = 1) {
  const [x0, y0] = polar(r, from);
  const [x1, y1] = polar(r, to);
  const span = Math.abs(to - from);
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${span > 180 ? 1 : 0} ${sweep} ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

/**
 * Design Playground only: a pill is described by where its middle sits and how long it is, so the
 * middle can never drift when the length changes. Compatibility is slot 0, centred on 12 o'clock
 * (0 degrees); the others sit a quarter turn apart, clockwise (right 90, bottom 180, left 270).
 */
export function centredSpan(centre: number, length: number): { from: number; to: number } {
  return { from: centre - length / 2, to: centre + length / 2 };
}

/** The middle angle of a span (used by tests and by the labels, which share the pill's centre). */
export function spanMiddle(span: { from: number; to: number }): number {
  return (span.from + span.to) / 2;
}

/** Each segment owns a quarter of the ring (top, right, bottom, left), with a small gap between. */
export const SLOT = 90;
export const GAP = 8;

/**
 * The four segments, in a fixed order and colour: Compatibility (12 o'clock), Lifestyle (right),
 * Interests (bottom), Values (left). Each pill is centred on its slot (0, 90, 180, 270 degrees) and
 * its length is `value` per cent of the room in its quarter, so the size is indicative and the value
 * itself is never displayed. Changing a length never moves a pill's middle (`centredSpan`).
 */
const SEGMENT_BASE = [
  { id: "compat", label: "Compatibility", value: 92, colour: "#7ec8a0" },
  { id: "lifestyle", label: "Lifestyle", value: 60, colour: "#7cc3f5" },
  { id: "interests", label: "Interests", value: 35, colour: "#b09fed" },
  { id: "values", label: "Values", value: 78, colour: "#e88fa4" },
] as const;
export type SegmentId = (typeof SEGMENT_BASE)[number]["id"];
export type SegmentValues = Record<SegmentId, number>;
export const DEFAULT_SEGMENT_VALUES = Object.fromEntries(
  SEGMENT_BASE.map((s) => [s.id, s.value]),
) as SegmentValues;

/** The four segments with their angles for the given lengths (per cent of the room in each quarter). */
export function ringSegments(values: SegmentValues = DEFAULT_SEGMENT_VALUES) {
  return SEGMENT_BASE.map((s, i) => {
    const length = ((SLOT - GAP) * Math.min(100, Math.max(2, values[s.id]))) / 100;
    return { ...s, value: values[s.id], centre: i * SLOT, ...centredSpan(i * SLOT, length) };
  });
}
