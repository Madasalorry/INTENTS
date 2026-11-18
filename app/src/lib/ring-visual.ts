/**
 * The Discover ring's shared visual: real geometry and pastel colours, usable by both the live,
 * animated ring (Discover only — `motion` stays confined there, docs/16) and a static version of
 * the same look for screens that show another person's score with no animation. The four parts are
 * the real score parts (docs/14): Distance, Age, Intent, Active. Positions and the four pastel
 * colours are fixed, matching the owner's reference design; nothing here is configurable per call.
 * No number, percentage or total is ever drawn (docs/15 A8 revision).
 */
import type { CopyKey } from "@/lib/copy";
import type { RingParts } from "@/lib/intents-score";
import { centredSpan } from "@/lib/ring-span";

export const RING_PARTS: { id: keyof RingParts; label: CopyKey; gradientId: string }[] = [
  { id: "distance", label: "ringDistance", gradientId: "ring-g-distance" },
  { id: "age", label: "ringAge", gradientId: "ring-g-age" },
  { id: "intent", label: "ringIntent", gradientId: "ring-g-intent" },
  { id: "active", label: "ringActive", gradientId: "ring-g-active" },
];

/** One fixed pastel per position (top, right, bottom, left) — a light centre into a deeper edge. */
export const RING_PASTELS: { from: string; to: string }[] = [
  { from: "#bdf2cf", to: "#4fae77" }, // top: pastel green
  { from: "#bfe0fb", to: "#4a93d9" }, // right: pastel blue
  { from: "#e4cdfb", to: "#9a63d6" }, // bottom: pastel purple
  { from: "#fbcfd6", to: "#d9647b" }, // left: pastel red
];

export const RING_CX = 130;
export const RING_R = 92;
const SLOT = 90;
const GAP = 8;

function polar(r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return [RING_CX + r * Math.sin(rad), RING_CX - r * Math.cos(rad)] as const;
}

export function ringArc(r: number, from: number, to: number, sweep: 0 | 1 = 1) {
  const [x0, y0] = polar(r, from);
  const [x1, y1] = polar(r, to);
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${Math.abs(to - from) > 180 ? 1 : 0} ${sweep} ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

/** Where each label runs: along the top, down the right, under the bottom, up the left. */
export const RING_LABEL_PATHS = [
  ringArc(RING_R + 20, -45, 45, 1),
  ringArc(RING_R + 28, 135, 45, 0),
  ringArc(RING_R + 29, 225, 135, 0),
  ringArc(RING_R + 28, 315, 225, 0),
];

/** The segment's span, centred on its slot so a longer or shorter arc never moves its middle. */
export function ringSegmentSpan(index: number, share: number) {
  return centredSpan(index * SLOT, (SLOT - GAP) * Math.max(0.02, share));
}
