import { Dialog } from "radix-ui";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { decidePage, lockAxis, rubberBand } from "@/lib/photo-swipe";
import { usePortalContainer, useReturnFocus } from "./portal-context";

/**
 * A full-screen image viewer (Radix Dialog). Swipe left or right (or tap the edges) to move
 * through a list of photos; Escape or the close button dismiss it. No wording is built in: the
 * close label, the "n of total" text and the bottom action area all come in as props, so this
 * stays pure chrome — a screen's own product actions (Express interest, Not for me, or nothing at
 * all) are passed as `actions` and keep whatever they already do.
 *
 * Plain Pointer Events and a CSS transform, no `motion` import: docs/16 confines that library to
 * the Discover ring. Respects reduced motion (no slide, the page jumps). The index only
 * announces after a real change, never on open, so screen readers are not spoken over.
 */
export function PhotoViewer({
  open,
  onOpenChange,
  photos,
  index,
  onIndexChange,
  name,
  closeLabel,
  positionLabel,
  previousLabel,
  nextLabel,
  actions,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  photos: string[];
  index: number;
  onIndexChange: (index: number) => void;
  /** Used only for the image's alt text and the Dialog's accessible title. */
  name: string;
  closeLabel: string;
  /** A template already filled in by the caller, e.g. "2 of 5". */
  positionLabel: string;
  previousLabel: string;
  nextLabel: string;
  /** The screen's own action area (Express interest / Not for me, or nothing). Optional. */
  actions?: ReactNode;
}) {
  const container = usePortalContainer();
  const returnFocus = useReturnFocus(open);
  const reduce = useReducedMotion();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [announce, setAnnounce] = useState("");
  const total = photos.length;
  const canPrevious = index > 0;
  const canNext = index < total - 1;

  const go = (direction: -1 | 1) => {
    const next = index + direction;
    if (next < 0 || next >= total) return;
    onIndexChange(next);
    setAnnounce(positionLabel);
  };

  // Pointer-driven paging: a ref, not state, moves the track on every move (no React re-render
  // mid-drag). Resets on a new pointerdown or if the page is hidden mid-gesture.
  const gesture = useRef<{
    id: number;
    x: number;
    y: number;
    axis: "x" | "y" | undefined;
    last: [number, number][];
  } | null>(null);
  const setDx = (px: number) => trackRef.current?.style.setProperty("--dx", `${px}px`);

  useEffect(() => {
    if (!open) return;
    const reset = () => {
      gesture.current = null;
      setDx(0);
    };
    window.addEventListener("pagehide", reset);
    return () => window.removeEventListener("pagehide", reset);
  }, [open]);

  function onPointerDown(event: React.PointerEvent) {
    if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0)) return;
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, axis: undefined, last: [] };
  }
  function onPointerMove(event: React.PointerEvent) {
    const g = gesture.current;
    if (!g || event.pointerId !== g.id) return;
    const dx = event.clientX - g.x;
    const dy = event.clientY - g.y;
    if (!g.axis) {
      const axis = lockAxis(dx, dy);
      if (!axis) return;
      g.axis = axis;
      if (axis === "x") {
        try {
          (event.target as Element).setPointerCapture(event.pointerId);
        } catch {
          // Pointer capture can fail (e.g. already released); the gesture still works without it.
        }
      }
    }
    if (g.axis !== "x") return;
    const now = performance.now();
    g.last.push([now, event.clientX]);
    while (g.last.length > 1 && now - g.last[0][0] > 100) g.last.shift();
    const hasTarget = dx < 0 ? canNext : canPrevious;
    setDx(reduce ? 0 : rubberBand(dx, hasTarget) * 0.4);
  }
  function finish(event: React.PointerEvent) {
    const g = gesture.current;
    if (!g || event.pointerId !== g.id) return;
    gesture.current = null;
    if (g.axis !== "x") return;
    const dx = event.clientX - g.x;
    const width = trackRef.current?.clientWidth ?? 1;
    const first = g.last[0];
    const lastPoint = g.last[g.last.length - 1];
    const velocity =
      first && lastPoint && lastPoint[0] > first[0] ? (lastPoint[1] - first[1]) / (lastPoint[0] - first[0]) : 0;
    const decision = decidePage({ dx, velocityPxPerMs: velocity, width, canPrevious, canNext });
    setDx(0);
    if (decision === "next") go(1);
    else if (decision === "previous") go(-1);
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal container={container}>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-ink" />
        <Dialog.Content
          onCloseAutoFocus={returnFocus}
          onOpenAutoFocus={(event) => event.preventDefault()}
          aria-describedby={undefined}
          className="fixed inset-0 z-[60] flex flex-col text-bg outline-none"
        >
          <Dialog.Title className="sr-only">{name}</Dialog.Title>
          <div className="flex items-center justify-between gap-2 p-3">
            <Dialog.Close asChild>
              <button
                type="button"
                className="grid min-h-11 min-w-11 place-items-center rounded-full bg-black/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                aria-label={closeLabel}
              >
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                </svg>
              </button>
            </Dialog.Close>
            {total > 1 && <span className="type-sm tabular-nums">{positionLabel}</span>}
          </div>
          <div
            className="relative flex-1 touch-none select-none overflow-hidden"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={finish}
            onPointerCancel={() => {
              gesture.current = null;
              setDx(0);
            }}
          >
            <div
              ref={trackRef}
              className={reduce ? "absolute inset-0" : "absolute inset-0 transition-transform"}
              style={{ transform: "translateX(var(--dx, 0px))" }}
            >
              {photos[index] && (
                <img src={photos[index]} alt="" className="size-full object-contain" draggable={false} />
              )}
            </div>
            {canPrevious && (
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label={previousLabel}
                className="absolute inset-y-0 left-0 w-1/5 min-w-11 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
              />
            )}
            {canNext && (
              <button
                type="button"
                onClick={() => go(1)}
                aria-label={nextLabel}
                className="absolute inset-y-0 right-0 w-1/5 min-w-11 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
              />
            )}
          </div>
          {actions && <div className="space-y-3 p-[var(--module-padding,1.25rem)]">{actions}</div>}
          <p role="status" aria-live="polite" className="sr-only">
            {announce}
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Local, so this file has no dependency on `motion` — just `matchMedia`. */
function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(query.matches);
    const onChange = () => setReduce(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return reduce;
}
