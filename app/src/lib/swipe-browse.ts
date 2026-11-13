/**
 * Swipe to browse (PR 1, playground demo only): the pure decisions behind `SwipeBrowse`.
 * Swipe left moves to the next person, swipe right to the previous one. Browsing only: a swipe
 * never sends interest, spends, passes, dismisses, blocks or reports. Import-free so node can
 * load it directly in tests.
 */

/** Tunable gesture constants. Distances are CSS pixels, speeds pixels per millisecond. */
export const SWIPE = {
  /** Movement before the gesture picks an axis. */
  slopPx: 10,
  /** Horizontal only when |dx| is more than this many times |dy|. */
  lockRatio: 1.2,
  /** A drag past this share of the width commits. */
  commitFraction: 0.25,
  /** A release at or above this speed counts as a flick. */
  flickPxPerMs: 0.5,
  /** A flick must also travel at least this far. */
  flickMinPx: 40,
  /**
   * Touches that start this close to either edge are left to the browser. 0 (owner decision
   * 2026-11-13): swipe works right up to the edges, since a page cannot block the OS back swipe anyway.
   */
  edgeGuardPx: 0,
  /** How far the content follows the finger when there is nobody in that direction. */
  rubber: 0.35,
} as const;

export type SwipeAxis = "x" | "y";
export type SwipeDecision = "next" | "previous" | "back";

/** The gesture's axis: undefined until the movement passes the slop, then "x" or "y". */
export function lockAxis(dx: number, dy: number): SwipeAxis | undefined {
  if (Math.hypot(dx, dy) < SWIPE.slopPx) return undefined;
  return Math.abs(dx) > Math.abs(dy) * SWIPE.lockRatio ? "x" : "y";
}

/** The offset to draw for a drag of dx: full when someone is there, damped when not. */
export function rubberBand(dx: number, hasTarget: boolean): number {
  return hasTarget ? dx : dx * SWIPE.rubber;
}

/**
 * What a released drag does. dx < 0 (moved left) means next, dx > 0 previous. Commits past
 * commitFraction of the width, or on a flick (fast and at least flickMinPx long). Never commits
 * towards a missing neighbour; "back" snaps to the start.
 */
export function decide({
  dx,
  elapsedMs,
  width,
  canPrevious,
  canNext,
}: {
  dx: number;
  elapsedMs: number;
  width: number;
  canPrevious: boolean;
  canNext: boolean;
}): SwipeDecision {
  if (!Number.isFinite(dx) || dx === 0) return "back";
  const direction: SwipeDecision = dx < 0 ? "next" : "previous";
  if (direction === "next" ? !canNext : !canPrevious) return "back";
  const distance = Math.abs(dx);
  const far = width > 0 && distance >= width * SWIPE.commitFraction;
  const speed = elapsedMs > 0 ? distance / elapsedMs : 0;
  const flick = speed >= SWIPE.flickPxPerMs && distance >= SWIPE.flickMinPx;
  return far || flick ? direction : "back";
}

/** True when a touch starts inside the outer edge band (none while edgeGuardPx is 0). */
export function edgeGuard(x: number, width: number): boolean {
  if (!(width > 0) || SWIPE.edgeGuardPx <= 0) return false;
  return x < SWIPE.edgeGuardPx || x > width - SWIPE.edgeGuardPx;
}

/** A horizontally scrolling photo strip's scroll position. */
export type StripMetrics = { scrollLeft: number; clientWidth: number; scrollWidth: number };

/** Sub-pixel slack, so a strip resting a fraction of a pixel short of its end counts as at the end. */
const STRIP_SLACK_PX = 1;

/**
 * Whether a strip can still scroll for a drag of dx: a leftward drag (dx < 0) reveals the next
 * photo, a rightward one the previous photo.
 */
export function stripCanScroll(strip: StripMetrics, dx: number): boolean {
  if (dx < 0) return strip.scrollLeft + strip.clientWidth < strip.scrollWidth - STRIP_SLACK_PX;
  if (dx > 0) return strip.scrollLeft > STRIP_SLACK_PX;
  return false;
}

/**
 * Who a horizontal drag moves, decided once from its first locked movement: the photo strip while
 * it can still scroll that way, otherwise the card (which browses people).
 */
export function dragTarget(strip: StripMetrics | null, dx: number): "strip" | "card" {
  return strip && stripCanScroll(strip, dx) ? "strip" : "card";
}

/** The strip's scrollLeft while dragged dx from startLeft, kept inside the strip. */
export function stripScrollLeft(startLeft: number, dx: number, strip: StripMetrics): number {
  const max = Math.max(0, strip.scrollWidth - strip.clientWidth);
  return Math.min(max, Math.max(0, startLeft - dx));
}

/**
 * How much an element is drawn scaled on screen: its on-screen width (getBoundingClientRect) over
 * its layout width (offsetWidth). The playground's "Fit" frame is a CSS transform scale (0.35 to
 * 1), so pointer deltas in screen pixels must be divided by this before they move anything laid
 * out inside it. 1 when either width is missing or not a positive number.
 */
export function elementScale(rectWidth: number, layoutWidth: number): number {
  if (!(rectWidth > 0) || !(layoutWidth > 0)) return 1;
  return rectWidth / layoutWidth;
}

/** A screen-pixel distance in the element's own (unscaled) CSS pixels. */
export function toLocal(screenPx: number, scale: number): number {
  return scale > 0 ? screenPx / scale : screenPx;
}

/** The photo offset nearest to scrollLeft (the start when there are none). */
export function nearestSnap(scrollLeft: number, offsets: number[]): number {
  let best = 0;
  let bestDistance = Infinity;
  for (const offset of offsets) {
    const distance = Math.abs(offset - scrollLeft);
    if (distance < bestDistance) {
      best = offset;
      bestDistance = distance;
    }
  }
  return best;
}
