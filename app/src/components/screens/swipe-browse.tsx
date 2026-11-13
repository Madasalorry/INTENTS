import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { decide, edgeGuard, lockAxis, rubberBand, type SwipeAxis } from "@/lib/swipe-browse";

/** Gestures that start on these keep their own behaviour (the level picker, links, the photo strip). */
const NO_SWIPE =
  'button, a, input, select, textarea, label, [role="slider"], [role="radio"], [data-no-swipe]';

type Gesture = {
  id: number;
  x: number;
  y: number;
  t: number;
  width: number;
  axis?: SwipeAxis;
  dx: number;
};

function reducedMotion(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/** The settle time in ms from --motion-duration (twice it, as in the swipe-settle utility). */
function settleMs(el: HTMLElement): number {
  const raw = parseFloat(getComputedStyle(el).getPropertyValue("--motion-duration"));
  const seconds = Number.isFinite(raw) ? raw : 0.15;
  return Math.max(0, seconds * 2 * 1000);
}

/**
 * Swipe to browse the Discover list: swipe left for the next person, right for the previous one.
 * Browsing only. A swipe never sends interest, spends, passes, dismisses, blocks or reports. The
 * caller keeps a Previous / Next control (BrowseNav, `quiet`) as the keyboard and screen-reader
 * alternative. Native Pointer Events and CSS only; no neighbouring profile is mounted while dragging.
 */
export function SwipeBrowse({
  index,
  total,
  onPrevious,
  onNext,
  children,
  className,
  testId,
}: {
  index: number;
  total: number;
  onPrevious: () => void;
  onNext: () => void;
  children: ReactNode;
  className?: string;
  testId?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const moveRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const settling = useRef(false);
  const suppressClick = useRef(false);
  const pendingEnter = useRef<"next" | "previous" | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const enabled = total > 1;
  const canPrevious = index > 0;
  const canNext = index < total - 1;

  // Latest handlers and limits, so the settle callback never calls a stale one.
  const latest = useRef({ onPrevious, onNext, canPrevious, canNext });
  latest.current = { onPrevious, onNext, canPrevious, canNext };

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // iOS Safari may never send pointercancel: drop any half-finished drag when the page is hidden.
  useEffect(() => {
    const onHide = () => reset();
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  });

  // The new person slides in from the side opposite the swipe (CSS keyframes, off under reduced motion).
  useLayoutEffect(() => {
    const el = moveRef.current;
    const dir = pendingEnter.current;
    pendingEnter.current = null;
    if (!el || !dir || reducedMotion()) return;
    el.classList.remove("swipe-enter-next", "swipe-enter-previous");
    void el.offsetWidth;
    el.classList.add(dir === "next" ? "swipe-enter-next" : "swipe-enter-previous");
  }, [index]);

  const place = (offset: number) => {
    const el = moveRef.current;
    if (el) el.style.transform = offset ? `translate3d(${offset}px, 0, 0)` : "";
  };

  const endDrag = () => {
    const wrap = wrapRef.current;
    if (wrap) wrap.style.userSelect = "";
    gesture.current = null;
    // The click that follows a drag lands after pointerup in the same task; clear afterwards.
    window.setTimeout(() => (suppressClick.current = false), 0);
  };

  /** Forget a drag that never ended cleanly and put the content back, without moving the list. */
  const reset = () => {
    const g = gesture.current;
    if (!g) return;
    endDrag();
    if (g.axis === "x" && !settling.current) {
      moveRef.current?.classList.remove("swipe-settle");
      place(0);
    }
  };

  /** Ease to `offset`, then run `done` once (transitionend, a timeout fallback, or at once). */
  const settle = (offset: number, done?: () => void) => {
    const el = moveRef.current;
    if (!el) return done?.();
    const ms = settleMs(el);
    const instant = reducedMotion() || ms === 0;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer.current);
      el.removeEventListener("transitionend", onEnd);
      el.classList.remove("swipe-settle");
      done?.();
    };
    const onEnd = (event: TransitionEvent) => {
      if (event.target === el && event.propertyName === "transform") finish();
    };
    if (instant) {
      el.classList.remove("swipe-settle");
      place(offset);
      return finish();
    }
    el.classList.remove("swipe-enter-next", "swipe-enter-previous");
    el.classList.add("swipe-settle");
    el.addEventListener("transitionend", onEnd);
    timer.current = window.setTimeout(finish, ms + 120);
    place(offset);
  };

  const release = (cancelled: boolean) => {
    const g = gesture.current;
    if (!g) return;
    const wasX = g.axis === "x";
    const { canPrevious: prev, canNext: next } = latest.current;
    const choice = cancelled
      ? "back"
      : decide({
          dx: g.dx,
          elapsedMs: performance.now() - g.t,
          width: g.width,
          canPrevious: prev,
          canNext: next,
        });
    endDrag();
    if (!wasX) return;
    if (choice === "back") {
      settle(0);
      return;
    }
    settling.current = true;
    settle(choice === "next" ? -g.width : g.width, () => {
      place(0);
      pendingEnter.current = choice;
      const { onNext: goNext, onPrevious: goPrevious } = latest.current;
      flushSync(() => (choice === "next" ? goNext() : goPrevious()));
      settling.current = false;
    });
  };

  if (!enabled) {
    return (
      <div className={className} data-testid={testId}>
        {children}
      </div>
    );
  }

  return (
    <div
      ref={wrapRef}
      className={`overflow-x-clip ${className ?? ""}`}
      style={{ touchAction: "pan-y pinch-zoom" }}
      data-testid={testId}
      onPointerDown={(event) => {
        // Every new pointer starts clean; a second finger (a pinch) only cancels the drag.
        reset();
        if (settling.current || !event.isPrimary) return;
        if (event.pointerType === "mouse" && event.button !== 0) return;
        const target = event.target as Element | null;
        if (target?.closest(NO_SWIPE)) return;
        if (event.pointerType === "touch" && edgeGuard(event.clientX, window.innerWidth)) return;
        gesture.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          t: performance.now(),
          width: event.currentTarget.getBoundingClientRect().width,
          dx: 0,
        };
      }}
      onPointerMove={(event) => {
        const g = gesture.current;
        if (!g || g.id !== event.pointerId) return;
        const dx = event.clientX - g.x;
        const dy = event.clientY - g.y;
        if (!g.axis) {
          g.axis = lockAxis(dx, dy);
          if (!g.axis) return;
          if (g.axis === "y") {
            // Vertical: hand the gesture back to scrolling.
            gesture.current = null;
            return;
          }
          // Horizontal from here on: take the pointer, stop text selection and the trailing click.
          event.currentTarget.setPointerCapture(event.pointerId);
          event.currentTarget.style.userSelect = "none";
          window.getSelection()?.removeAllRanges();
          suppressClick.current = true;
          moveRef.current?.classList.remove(
            "swipe-settle",
            "swipe-enter-next",
            "swipe-enter-previous",
          );
        }
        g.dx = dx;
        const { canPrevious: prev, canNext: next } = latest.current;
        place(rubberBand(dx, dx < 0 ? next : prev));
      }}
      onPointerUp={(event) => {
        if (gesture.current?.id === event.pointerId) release(false);
      }}
      onPointerCancel={(event) => {
        if (gesture.current?.id === event.pointerId) release(true);
      }}
      onLostPointerCapture={(event) => {
        // Only the wrapper's own capture counts: taking capture from a child (touch pointers are
        // captured implicitly by their target) fires lostpointercapture on that child, which bubbles.
        if (event.target !== event.currentTarget) return;
        if (gesture.current?.id === event.pointerId) release(true);
      }}
      onClickCapture={(event) => {
        if (!suppressClick.current) return;
        suppressClick.current = false;
        event.preventDefault();
        event.stopPropagation();
      }}
      onDragStart={(event) => {
        if (gesture.current) event.preventDefault();
      }}
    >
      <div
        ref={moveRef}
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget) {
            event.currentTarget.classList.remove("swipe-enter-next", "swipe-enter-previous");
          }
        }}
      >
        {children}
      </div>
    </div>
  );
}
