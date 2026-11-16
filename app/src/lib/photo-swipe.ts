/**
 * Pure paging logic for the full-screen photo viewer (components/ui/photo-viewer.tsx). Self
 * contained: it does not depend on the Discover browse gesture (src/lib/swipe-browse.ts, a
 * separate, not-yet-merged feature), so the two can land independently. No `motion` import
 * anywhere near this: it is plain Pointer Events plus a CSS transform, same boundary as the rest
 * of the live app (docs/16 confines `motion` to the Discover ring).
 */
export const PHOTO_SWIPE = {
  slopPx: 10,
  lockRatio: 1.2,
  commitFraction: 0.25,
  flickPxPerMs: 0.5,
  flickMinPx: 40,
  rubber: 0.35,
} as const;

/** Undefined until movement passes the slop, then "x" (page) or "y" (let the page/sheet scroll). */
export function lockAxis(dx: number, dy: number): "x" | "y" | undefined {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < PHOTO_SWIPE.slopPx) return undefined;
  return Math.abs(dx) > Math.abs(dy) * PHOTO_SWIPE.lockRatio ? "x" : "y";
}

/** Resistance at the first or last photo, so dragging past either end snaps straight back. */
export function rubberBand(dx: number, hasTarget: boolean): number {
  return hasTarget ? dx : dx * PHOTO_SWIPE.rubber;
}

/**
 * "next" / "previous" / "stay" (snap back): dx < 0 is next, dx > 0 is previous. Commits on a slow
 * drag past a quarter of the width, or a quick flick of at least flickMinPx. Never commits toward
 * an end that has no photo.
 */
export function decidePage(input: {
  dx: number;
  velocityPxPerMs: number;
  width: number;
  canPrevious: boolean;
  canNext: boolean;
}): "next" | "previous" | "stay" {
  const { dx, velocityPxPerMs, width, canPrevious, canNext } = input;
  if (width <= 0 || dx === 0) return "stay";
  const direction = dx < 0 ? "next" : "previous";
  const has = direction === "next" ? canNext : canPrevious;
  if (!has) return "stay";
  const far = Math.abs(dx) >= PHOTO_SWIPE.commitFraction * width;
  const flick =
    Math.abs(velocityPxPerMs) >= PHOTO_SWIPE.flickPxPerMs &&
    Math.abs(dx) >= PHOTO_SWIPE.flickMinPx &&
    Math.sign(velocityPxPerMs) === Math.sign(dx);
  return far || flick ? direction : "stay";
}
