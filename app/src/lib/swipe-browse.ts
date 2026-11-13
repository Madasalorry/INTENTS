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
  /** Touches that start this close to either edge are left to the browser (iOS back swipe). */
  edgeGuardPx: 24,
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

/** True when a touch starts inside the outer edge band, where the browser's own back swipe lives. */
export function edgeGuard(x: number, width: number): boolean {
  if (!(width > 0)) return false;
  return x < SWIPE.edgeGuardPx || x > width - SWIPE.edgeGuardPx;
}
