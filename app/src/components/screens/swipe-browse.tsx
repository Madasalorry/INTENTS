import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { flushSync } from "react-dom";
import {
  decide,
  dragTarget,
  edgeGuard,
  elementScale,
  lockAxis,
  nearestSnap,
  rubberBand,
  stripScrollLeft,
  toLocal,
  type SwipeAxis,
} from "@/lib/swipe-browse";

/**
 * Gestures that start in text fields keep their own behaviour (typing, selecting). Everything else
 * swipes, controls included: a tap still clicks; only a drag that locks horizontal swipes.
 */
const NO_SWIPE = 'input, textarea, select, [contenteditable="true"]';
/** A horizontally scrolling photo strip inside the card (Gallery), handed the drag while it can scroll. */
const STRIP = "[data-swipe-scroll]";
/** The kit's sheets, dialogs and menus open inside the same screen; drags on them never browse. */
const OVERLAY =
  '[role="dialog"], [role="alertdialog"], [role="listbox"], [data-radix-popper-content-wrapper], .overlay-dim';
/** Vertical scrolling stays with the browser; horizontal drags and zoom come to the swipe. */
const TOUCH_ACTION = "pan-y";

type Gesture = {
  id: number;
  x: number;
  y: number;
  t: number;
  /** The wrapper's on-screen width (screen pixels), for the commit threshold. */
  width: number;
  /** On-screen size over layout size: below 1 inside the playground's scaled "Fit" frame. */
  scale: number;
  axis?: SwipeAxis;
  dx: number;
  /** Who this drag moves, fixed at the horizontal lock. */
  target?: "strip" | "card";
  strip: HTMLElement | null;
  stripStart: number;
};

function stripOffsets(strip: HTMLElement): number[] {
  const left = strip.getBoundingClientRect().left;
  return Array.from(strip.children).map(
    (child) => child.getBoundingClientRect().left - left + strip.scrollLeft,
  );
}

/** Snap a hand-scrolled strip to its nearest photo, then give it back its CSS scroll snapping. */
function snapStrip(strip: HTMLElement) {
  const left = nearestSnap(strip.scrollLeft, stripOffsets(strip));
  const instant = reducedMotion() || settleMs(strip) === 0;
  let restored = false;
  const restore = () => {
    if (restored) return;
    restored = true;
    strip.removeEventListener("scrollend", restore);
    strip.style.scrollSnapType = "";
  };
  if (instant || Math.abs(strip.scrollLeft - left) < 1) {
    strip.scrollLeft = left;
    return restore();
  }
  strip.addEventListener("scrollend", restore);
  window.setTimeout(restore, 1000);
  strip.scrollTo({ left, behavior: "smooth" });
}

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
 * caller keeps a Previous / Next control (BrowseNav, variant "icons") for keyboard, screen-reader
 * and no-swipe users. Swipe works everywhere on the card, or on the whole `area` when one is given
 * (the playground's phone screen): edges, header, controls (a tap still clicks) and the photo strip,
 * which scrolls first and browses once it is at its end. Pointer deltas are screen pixels for the
 * decision and layout pixels for what moves, so it works inside a CSS-scaled frame. Native Pointer
 * Events and CSS only; no neighbouring profile is mounted while dragging.
 */
export function SwipeBrowse({
  index,
  total,
  onPrevious,
  onNext,
  children,
  controls,
  className,
  testId,
  area,
}: {
  index: number;
  total: number;
  onPrevious: () => void;
  onNext: () => void;
  children: ReactNode;
  /** Previous / Next, inside the swipe area (a drag from them swipes) but not moved with the card. */
  controls?: ReactNode;
  className?: string;
  testId?: string;
  /**
   * A CSS selector for an ancestor that takes the gesture instead of the wrapper (the playground
   * passes its phone screen), so a drag from anywhere on it browses. Only the card moves.
   */
  area?: string;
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
    const areaEl = wrap?.closest<HTMLElement>("[data-swipe-area]");
    if (areaEl) areaEl.style.userSelect = "";
    gesture.current = null;
    // The click that follows a drag lands after pointerup in the same task; clear afterwards.
    window.setTimeout(() => (suppressClick.current = false), 0);
  };

  /** Forget a drag that never ended cleanly and put the content back, without moving the list. */
  const reset = () => {
    const g = gesture.current;
    if (!g) return;
    endDrag();
    if (g.target === "strip" && g.strip) return snapStrip(g.strip);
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
    if (g.target === "strip" && g.strip) {
      endDrag();
      return snapStrip(g.strip);
    }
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
    const out = toLocal(g.width, g.scale);
    settle(choice === "next" ? -out : out, () => {
      place(0);
      pendingEnter.current = choice;
      const { onNext: goNext, onPrevious: goPrevious } = latest.current;
      flushSync(() => (choice === "next" ? goNext() : goPrevious()));
      settling.current = false;
    });
  };

  /*
   * The pointer handlers. They only read refs, so the listeners below (attached once to the gesture
   * area) always call the current ones through `handlers.current`.
   */
  const onPointerDown = (event: PointerEvent, area: HTMLElement) => {
    // Every new pointer starts clean; a second finger (a pinch) only cancels the drag.
    reset();
    const wrap = wrapRef.current;
    if (!wrap || settling.current || !event.isPrimary) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const target = event.target as Element | null;
    if (target?.closest(NO_SWIPE) || target?.closest(OVERLAY)) return;
    if (event.pointerType === "touch" && edgeGuard(event.clientX, window.innerWidth)) return;
    const strip = target?.closest<HTMLElement>(STRIP) ?? null;
    const rect = wrap.getBoundingClientRect().width;
    gesture.current = {
      strip: strip && wrap.contains(strip) && area.contains(strip) ? strip : null,
      stripStart: 0,
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      t: performance.now(),
      width: rect,
      scale: elementScale(rect, wrap.offsetWidth),
      dx: 0,
    };
  };

  const onPointerMove = (event: PointerEvent, area: HTMLElement) => {
    const g = gesture.current;
    if (!g || g.id !== event.pointerId) return;
    // Screen pixels: the axis lock, the threshold and the flick speed are about the finger.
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
      area.setPointerCapture(event.pointerId);
      area.style.userSelect = "none";
      window.getSelection()?.removeAllRanges();
      suppressClick.current = true;
      // A drag starting on the photo strip only ever scrolls it (Task B, 2026-11-17); the card
      // only browses people for a drag starting outside the photo.
      g.target = dragTarget(g.strip);
      if (g.target === "strip" && g.strip) {
        g.stripStart = g.strip.scrollLeft;
        g.strip.style.scrollSnapType = "none";
      } else {
        moveRef.current?.classList.remove(
          "swipe-settle",
          "swipe-enter-next",
          "swipe-enter-previous",
        );
      }
    }
    g.dx = dx;
    // Layout pixels: what moves is drawn inside a possibly scaled frame, so it follows the finger.
    const local = toLocal(dx, g.scale);
    if (g.target === "strip" && g.strip) {
      g.strip.scrollLeft = stripScrollLeft(g.stripStart, local, g.strip);
      return;
    }
    const { canPrevious: prev, canNext: next } = latest.current;
    place(rubberBand(local, dx < 0 ? next : prev));
  };

  const handlers = useRef({ onPointerDown, onPointerMove, release, reset });
  handlers.current = { onPointerDown, onPointerMove, release, reset };

  // The gesture area: the wrapper itself, or the closest `area` ancestor (the playground's whole
  // phone screen), so a drag that starts anywhere on it browses while only the card moves.
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!enabled || !wrap) return;
    const el = (area ? wrap.closest<HTMLElement>(area) : null) ?? wrap;
    // touch-action is cut off at every scroll container, so set it on each element from the
    // wrapper up to the area (the phone screen's scroller included), not on the area alone.
    const chain: HTMLElement[] = [];
    for (let node = wrap.parentElement; node && el !== wrap; node = node.parentElement) {
      chain.push(node);
      if (node === el) break;
    }
    if (el === wrap) chain.push(wrap);
    const previous = chain.map((node) => node.style.touchAction);
    for (const node of chain) node.style.touchAction = TOUCH_ACTION;
    const ownsArea = el !== wrap;
    if (ownsArea) el.setAttribute("data-swipe-area", "");
    const h = () => handlers.current;
    const down = (event: PointerEvent) => h().onPointerDown(event, el);
    const move = (event: PointerEvent) => h().onPointerMove(event, el);
    const up = (event: PointerEvent) => {
      if (gesture.current?.id === event.pointerId) h().release(false);
    };
    const cancel = (event: PointerEvent) => {
      if (gesture.current?.id === event.pointerId) h().release(true);
    };
    const lost = (event: PointerEvent) => {
      // Only the area's own capture counts: taking capture from a child (touch pointers are
      // captured implicitly by their target) fires lostpointercapture on that child, which bubbles.
      if (event.target !== el) return;
      if (gesture.current?.id === event.pointerId) h().release(true);
    };
    const click = (event: MouseEvent) => {
      if (!suppressClick.current) return;
      suppressClick.current = false;
      event.preventDefault();
      event.stopPropagation();
    };
    const drag = (event: DragEvent) => {
      if (gesture.current) event.preventDefault();
    };
    el.addEventListener("pointerdown", down);
    // Move, up and cancel on the window: a mouse drag that leaves a small (scaled) screen before
    // the axis lock takes capture still belongs to the gesture. Filtered by pointer id.
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    el.addEventListener("lostpointercapture", lost);
    el.addEventListener("click", click, true);
    el.addEventListener("dragstart", drag);
    return () => {
      h().reset();
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      el.removeEventListener("lostpointercapture", lost);
      el.removeEventListener("click", click, true);
      el.removeEventListener("dragstart", drag);
      chain.forEach((node, i) => (node.style.touchAction = previous[i]));
      el.style.userSelect = "";
      if (ownsArea) el.removeAttribute("data-swipe-area");
    };
  }, [enabled, area]);

  if (!enabled) {
    return (
      <div className={className} data-testid={testId}>
        <div>{children}</div>
        {controls}
      </div>
    );
  }

  return (
    <div
      ref={wrapRef}
      className={`overflow-x-clip ${className ?? ""}`}
      style={{ touchAction: TOUCH_ACTION }}
      data-swipe-browse=""
      data-testid={testId}
    >
      <div
        ref={moveRef}
        className="w-full"
        style={{ display: "grid", gridAutoFlow: "column", gridAutoColumns: "100%" }}
        onAnimationEnd={(event) => {
          if (event.target === event.currentTarget) {
            event.currentTarget.classList.remove("swipe-enter-next", "swipe-enter-previous");
          }
        }}
      >
        {children}
      </div>
      {controls}
    </div>
  );
}
