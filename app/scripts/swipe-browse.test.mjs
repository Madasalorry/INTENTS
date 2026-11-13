// Swipe to browse (PR 1, playground demo only): the pure gesture logic and the source guardrails.
// Browsing only (docs/15): no like / nope, no stamps or hearts, no motion library (docs/16).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  SWIPE,
  decide,
  dragTarget,
  edgeGuard,
  elementScale,
  lockAxis,
  nearestSnap,
  rubberBand,
  stripCanScroll,
  stripScrollLeft,
  toLocal,
} from "../src/lib/swipe-browse.ts";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const read = (rel) => readFileSync(join(SRC, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const base = { elapsedMs: 1000, width: 400, canPrevious: true, canNext: true };

test("SWIPE keeps the agreed tunable constants", () => {
  assert.deepEqual(
    { ...SWIPE },
    {
      slopPx: 10,
      lockRatio: 1.2,
      commitFraction: 0.25,
      flickPxPerMs: 0.5,
      flickMinPx: 40,
      edgeGuardPx: 0,
      rubber: 0.35,
    },
  );
});

test("lockAxis waits for the slop", () => {
  assert.equal(lockAxis(0, 0), undefined);
  assert.equal(lockAxis(5, 5), undefined);
  assert.equal(lockAxis(9, 0), undefined);
  assert.equal(lockAxis(-9.9, 0), undefined);
  assert.equal(lockAxis(10, 0), "x");
  assert.equal(lockAxis(0, -10), "y");
});

test("lockAxis is horizontal only when |dx| > |dy| * lockRatio", () => {
  assert.equal(lockAxis(20, 0), "x");
  assert.equal(lockAxis(-20, 0), "x");
  assert.equal(lockAxis(13, 10), "x");
  assert.equal(lockAxis(12, 10), "y"); // exactly 1.2: not more, so vertical
  assert.equal(lockAxis(-12, -10), "y");
  assert.equal(lockAxis(10, 10), "y");
  assert.equal(lockAxis(3, 20), "y");
  assert.equal(lockAxis(-30, 24), "x");
});

test("rubberBand follows fully with a target and resists without one", () => {
  assert.equal(rubberBand(100, true), 100);
  assert.equal(rubberBand(-100, true), -100);
  assert.equal(rubberBand(100, false), 35);
  assert.equal(rubberBand(-100, false), -35);
  assert.equal(rubberBand(0, false), 0);
  assert.ok(Math.abs(rubberBand(40, false)) < 40);
});

test("decide: left is next, right is previous, past a quarter of the width", () => {
  assert.equal(decide({ ...base, dx: -100 }), "next");
  assert.equal(decide({ ...base, dx: 100 }), "previous");
  assert.equal(decide({ ...base, dx: -99 }), "back");
  assert.equal(decide({ ...base, dx: 99 }), "back");
  assert.equal(decide({ ...base, dx: -300 }), "next");
});

test("decide: a short slow drag snaps back; no movement is back", () => {
  assert.equal(decide({ ...base, dx: -20 }), "back");
  assert.equal(decide({ ...base, dx: 0 }), "back");
  assert.equal(decide({ ...base, dx: Number.NaN }), "back");
});

test("decide: a flick commits when fast and at least flickMinPx (40 px) long", () => {
  // 40 px in 80 ms = 0.5 px/ms, exactly the flick speed and the minimum distance.
  assert.equal(decide({ ...base, dx: -40, elapsedMs: 80 }), "next");
  assert.equal(decide({ ...base, dx: 40, elapsedMs: 80 }), "previous");
  // Fast but too short (the old three-slop rule would have committed 30 px).
  assert.equal(decide({ ...base, dx: -30, elapsedMs: 10 }), "back");
  assert.equal(decide({ ...base, dx: -39, elapsedMs: 10 }), "back");
  // Long enough but too slow.
  assert.equal(decide({ ...base, dx: -40, elapsedMs: 100 }), "back");
  // Zero elapsed time is not a flick (no division by zero).
  assert.equal(decide({ ...base, dx: -40, elapsedMs: 0 }), "back");
});

test("decide never commits towards a missing neighbour (no wrap, no loop)", () => {
  assert.equal(decide({ ...base, dx: -300, canNext: false }), "back");
  assert.equal(decide({ ...base, dx: 300, canPrevious: false }), "back");
  assert.equal(decide({ ...base, dx: -60, elapsedMs: 10, canNext: false }), "back");
  // The other direction still works at an end.
  assert.equal(decide({ ...base, dx: 300, canNext: false }), "previous");
  assert.equal(decide({ ...base, dx: -300, canPrevious: false }), "next");
  assert.equal(decide({ ...base, dx: -300, canPrevious: false, canNext: false }), "back");
});

test("decide with zero width only commits on a flick", () => {
  assert.equal(decide({ ...base, width: 0, dx: -300 }), "back");
  assert.equal(decide({ ...base, width: 0, dx: -60, elapsedMs: 50 }), "next");
});

test("edgeGuard is off (0 px, owner decision 2026-11-13): swipe works up to the edges", () => {
  for (const x of [0, 1, 23, 200, 370, 392, 393]) assert.equal(edgeGuard(x, 393), false, String(x));
  assert.equal(edgeGuard(10, 0), false);
});

// Two photos of 365 px: scrollWidth 730.
const at = (scrollLeft, scrollWidth = 730, clientWidth = 365) => ({
  scrollLeft,
  scrollWidth,
  clientWidth,
});

test("stripCanScroll: leftward drags need room on the right, rightward drags room on the left", () => {
  assert.equal(stripCanScroll(at(0), -50), true);
  assert.equal(stripCanScroll(at(0), 50), false);
  assert.equal(stripCanScroll(at(365), -50), false);
  assert.equal(stripCanScroll(at(365), 50), true);
  assert.equal(stripCanScroll(at(180), -50), true);
  assert.equal(stripCanScroll(at(180), 50), true);
  // Sub-pixel resting positions count as at the end.
  assert.equal(stripCanScroll(at(364.5), -50), false);
  assert.equal(stripCanScroll(at(0.5), 50), false);
  // One photo never scrolls.
  assert.equal(stripCanScroll(at(0, 365), -50), false);
  assert.equal(stripCanScroll(at(0, 365), 50), false);
  assert.equal(stripCanScroll(at(100), 0), false);
});

test("dragTarget: the strip while it can scroll that way, else the card browses", () => {
  assert.equal(dragTarget(null, -50), "card");
  assert.equal(dragTarget(null, 50), "card");
  assert.equal(dragTarget(at(0), -50), "strip");
  assert.equal(dragTarget(at(0), 50), "card");
  assert.equal(dragTarget(at(365), -50), "card");
  assert.equal(dragTarget(at(365), 50), "strip");
  assert.equal(dragTarget(at(0, 365), -50), "card");
});

test("stripScrollLeft follows the finger and stays inside the strip", () => {
  assert.equal(stripScrollLeft(0, -100, at(0)), 100);
  assert.equal(stripScrollLeft(365, 100, at(365)), 265);
  assert.equal(stripScrollLeft(0, -500, at(0)), 365);
  assert.equal(stripScrollLeft(0, 100, at(0)), 0);
  assert.equal(stripScrollLeft(0, -100, at(0, 300, 365)), 0);
});

test("nearestSnap picks the closest photo offset", () => {
  assert.equal(nearestSnap(100, [0, 365]), 0);
  assert.equal(nearestSnap(183, [0, 365]), 365);
  assert.equal(nearestSnap(182, [0, 365]), 0);
  assert.equal(nearestSnap(700, [0, 365, 730]), 730);
  assert.equal(nearestSnap(50, []), 0);
});

test("elementScale: on-screen width over layout width, 1 when unknown", () => {
  assert.equal(elementScale(186.5, 373), 0.5);
  assert.ok(Math.abs(elementScale(298.4, 373) - 0.8) < 1e-9);
  assert.equal(elementScale(373, 373), 1);
  assert.equal(elementScale(0, 373), 1);
  assert.equal(elementScale(200, 0), 1);
  assert.equal(elementScale(Number.NaN, 373), 1);
});

test("toLocal: screen pixels to layout pixels inside a scaled frame", () => {
  assert.equal(toLocal(50, 0.5), 100);
  assert.equal(toLocal(-80, 0.8), -100);
  assert.equal(toLocal(40, 1), 40);
  assert.equal(toLocal(40, 0), 40);
});

test("scaled frame: the decision is the same at any scale (screen px in, screen width in)", () => {
  const layoutWidth = 353;
  for (const scale of [0.35, 0.47, 0.5, 0.8, 1]) {
    const width = layoutWidth * scale;
    // A drag of 30% of the visible card commits; 20% (slow) snaps back.
    const opts = { elapsedMs: 2000, canPrevious: true, canNext: true, width };
    assert.equal(decide({ ...opts, dx: -0.3 * width }), "next", `scale ${scale}`);
    assert.equal(decide({ ...opts, dx: 0.2 * width }), "back", `scale ${scale}`);
    // The card follows the finger: the layout offset drawn at this scale equals the screen drag.
    assert.equal(Math.round(toLocal(-0.3 * width, scale) * scale), Math.round(-0.3 * width));
  }
});

const component = read("components/screens/swipe-browse.tsx");
const logic = read("lib/swipe-browse.ts");

test("neither swipe file imports motion, framer-motion or a gesture library", () => {
  for (const src of [component, logic]) {
    assert.doesNotMatch(src, /from\s+["'](motion|motion\/react|framer-motion)["']/);
    assert.doesNotMatch(src, /@use-gesture|react-swipeable|hammerjs/);
  }
  assert.doesNotMatch(logic, /^\s*import\s/m, "the logic stays import-free");
});

test("swipe only browses: no like / nope, stamps, hearts or interest calls", () => {
  for (const src of [strip(component), strip(logic)]) {
    assert.doesNotMatch(src, /\b(like|liked|nope|heart|stamp|superlike|streak)\b/i);
    assert.doesNotMatch(src, /rotate\(|allocateInterest|reciprocate|dismiss|onPass|onChoose/);
  }
});

test("the wrapper is pan-y, swipes over controls, skips text fields only, and is off for one person", () => {
  assert.match(component, /const TOUCH_ACTION = "pan-y pinch-zoom";/);
  assert.match(component, /style=\{\{ touchAction: TOUCH_ACTION \}\}/);
  assert.match(
    component,
    /const NO_SWIPE = 'input, textarea, select, \[contenteditable="true"\]';/,
  );
  assert.doesNotMatch(component, /data-no-swipe|\[role="slider"\]|\[role="radio"\]|'button,/);
  assert.match(component, /const STRIP = "\[data-swipe-scroll\]"/);
  assert.match(component, /data-swipe-browse=""/);
  assert.match(component, /setPointerCapture/);
  assert.match(component, /suppressClick\.current = true/);
  assert.match(component, /total > 1/);
  assert.match(component, /data-testid=\{testId\}/);
  assert.match(component, /prefers-reduced-motion: reduce/);
  assert.doesNotMatch(component, /addEventListener\(\s*["']keydown/, "no global arrow keys");
});

test("the photo strip handoff: target fixed at the lock, scrolled by hand, snapped on release", () => {
  const move = component.slice(
    component.indexOf("const onPointerMove ="),
    component.indexOf("const handlers = useRef"),
  );
  const lock = move.slice(move.indexOf("if (!g.axis)"), move.indexOf("g.dx = dx;"));
  assert.match(lock, /g\.target = dragTarget\(g\.strip, dx\)/, "decided once, at the first lock");
  assert.match(lock, /scrollSnapType = "none"/);
  assert.match(move, /const local = toLocal\(dx, g\.scale\)/);
  assert.match(move, /stripScrollLeft\(g\.stripStart, local, g\.strip\)/);
  assert.match(move, /place\(rubberBand\(local, /);
  assert.match(component, /nearestSnap\(strip\.scrollLeft, stripOffsets\(strip\)\)/);
  assert.match(component, /behavior: "smooth"/);
  assert.match(component, /const instant = reducedMotion\(\) \|\| settleMs\(strip\) === 0/);
  assert.match(component, /window\.setTimeout\(restore, \d+\)/);
});

test("robust on iOS: resets on pointerdown, lostpointercapture and pagehide; no pointer preventDefault", () => {
  const down = component.slice(
    component.indexOf("const onPointerDown ="),
    component.indexOf("const onPointerMove ="),
  );
  assert.match(down, /reset\(\)/);
  assert.match(
    component,
    /const lost = \(event: PointerEvent\) => \{[\s\S]*?if \(event\.target !== el\) return;[\s\S]*?release\(true\)/,
  );
  assert.match(component, /addEventListener\("pagehide"/);
  assert.match(component, /removeEventListener\("pagehide"/);
  const pointer = component.slice(
    component.indexOf("const onPointerDown ="),
    component.indexOf("const click ="),
  );
  assert.doesNotMatch(pointer, /preventDefault/);
  // Reduced motion (or a zero duration) commits at once; otherwise a timeout backs up transitionend.
  assert.match(component, /const instant = reducedMotion\(\) \|\| ms === 0/);
  assert.match(component, /window\.setTimeout\(finish, ms \+ \d+\)/);
});

test("whole-screen area and scaled frame: area listeners, touch-action chain, screen vs layout px", () => {
  assert.match(component, /area\?: string;/);
  assert.match(component, /wrap\.closest<HTMLElement>\(area\)/);
  // touch-action on every element from the wrapper up to the area (scrollers cut it off).
  assert.match(component, /for \(const node of chain\) node\.style\.touchAction = TOUCH_ACTION;/);
  assert.match(
    component,
    /chain\.forEach\(\(node, i\) => \(node\.style\.touchAction = previous\[i\]\)\)/,
  );
  assert.match(component, /el\.addEventListener\("pointerdown", down\)/);
  // Move / up / cancel on the window, so a drag leaving a small scaled screen before capture counts.
  for (const type of ["pointermove", "pointerup", "pointercancel"]) {
    assert.match(component, new RegExp(`window\\.addEventListener\\("${type}"`));
    assert.match(component, new RegExp(`window\\.removeEventListener\\("${type}"`));
  }
  assert.match(component, /area\.setPointerCapture\(event\.pointerId\)/);
  assert.match(component, /scale: elementScale\(rect, wrap\.offsetWidth\)/);
  assert.match(component, /const out = toLocal\(g\.width, g\.scale\)/);
  // Sheets, dialogs and menus opened inside the same screen never browse.
  assert.match(component, /target\?\.closest\(OVERLAY\)/);
  assert.match(component, /\[role="dialog"\]/);
  const screens = read("components/playground/preview/screens.tsx");
  assert.match(screens, /<SwipeBrowse[\s\S]*?area="\[data-preview-scope\]"/);
  assert.match(read("components/playground/preview/device-frame.tsx"), /data-preview-scope/);
});

test("Gallery's photo strip carries data-swipe-scroll; pan-y only inside a swipe wrapper", () => {
  const profile = read("components/screens/profile.tsx");
  const gallery = profile.slice(
    profile.indexOf("export function Gallery"),
    profile.indexOf("export type PublicProfileProps"),
  );
  assert.match(gallery, /<div\s+data-swipe-scroll\s+className="[^"]*overflow-x-auto/);
  assert.doesNotMatch(profile, /data-no-swipe|touch-action|touchAction/);
  assert.match(
    read("styles.css"),
    /\[data-swipe-browse\] \[data-swipe-scroll\] \{\s*touch-action: pan-y pinch-zoom;\s*\}/,
  );
});

const shell = read("components/screens/shell.tsx");
const nav = shell.slice(
  shell.indexOf("export function BrowseNav"),
  shell.indexOf("export type ShellNote"),
);
const part = (from, to) => nav.slice(nav.indexOf(from), to ? nav.indexOf(to) : undefined);

test("BrowseNav: variant text is the default and its markup is unchanged", () => {
  assert.match(shell, /export type BrowseNavVariant = "text" \| "icons";/);
  assert.match(nav, /variant = "text"/);
  const text = part('if (variant === "text")', "const atStart");
  assert.match(
    text,
    /<nav className="flex items-center justify-between type-sm" aria-label=\{t\("discoverBrowse"\)\}>/,
  );
  assert.match(
    text,
    /disabled=\{index === 0\} className="min-h-11 px-3 disabled:opacity-40" onClick=\{onPrevious\}/,
  );
  assert.match(
    text,
    /disabled=\{index >= total - 1\} className="min-h-11 px-3 disabled:opacity-40" onClick=\{onNext\}/,
  );
  assert.match(
    text,
    /<span className="text-muted">\s*<T k="discoverPosition" vars=\{\{ n: index \+ 1, total \}\} \/>/,
  );
  assert.doesNotMatch(text, /aria-live|role="status"|sr-only/);
});

test("BrowseNav: icons are 44 px chevrons named by the existing copy keys", () => {
  const icons = part("const atStart");
  assert.match(shell, /const ICON_BUTTON =\s*"inline-flex size-11 /);
  assert.match(icons, /aria-label=\{t\("discoverPrevious"\)\}/);
  assert.match(icons, /aria-label=\{t\("discoverNext"\)\}/);
  assert.match(icons, /aria-disabled=\{atStart\}/);
  assert.match(icons, /aria-disabled=\{atEnd\}/);
  assert.match(icons, /onClick=\{atStart \? undefined : onPrevious\}/);
  assert.match(icons, /onClick=\{atEnd \? undefined : onNext\}/);
  assert.doesNotMatch(icons, /\sdisabled=/, "focus stays at the ends");
  assert.match(icons, /<ChevronLeft aria-hidden/);
  assert.match(icons, /<ChevronRight aria-hidden/);
  assert.match(icons, /<span className="sr-only">\s*<T k="discoverPosition"/);
  assert.match(icons, /\{status\}/);
  assert.match(shell, /import \{ ChevronLeft, ChevronRight \} from "lucide-react";/);
  assert.doesNotMatch(nav, /quiet|focus-within:not-sr-only/);
});

test("BrowseNav: the polite status speaks only after a move and never takes focus", () => {
  assert.match(nav, /<span role="status" aria-live="polite" className="sr-only">/);
  assert.match(nav, /moved === null \? "" : t\("discoverPosition"/);
  assert.match(nav, /useState<number \| null>\(null\)/);
  assert.match(nav, /if \(seen !== index\) \{\s*setSeen\(index\);\s*setMoved\(index\);/);
  assert.doesNotMatch(nav, /\.focus\(|autoFocus/);
});

test("live Discover is untouched in PR 1; the playground demo uses the icon controls", () => {
  assert.doesNotMatch(read("routes/index.tsx"), /SwipeBrowse|variant=/);
  const screens = read("components/playground/preview/screens.tsx");
  assert.match(screens, /<SwipeBrowse/);
  assert.match(screens, /controls=\{\s*<BrowseNav\s+variant="icons"/);
  assert.doesNotMatch(screens, /Browse controls|"Hidden"/);
});

test("swipe keyframes are used only by reduced-motion-safe utilities on the motion tokens", () => {
  const css = read("styles.css");
  for (const name of ["swipe-in-from-right", "swipe-in-from-left"])
    assert.match(css, new RegExp(`@keyframes ${name}`));
  for (const name of ["swipe-settle", "swipe-enter-next", "swipe-enter-previous"]) {
    const start = css.indexOf(`@utility ${name} {`);
    assert.ok(start >= 0, name);
    const block = css.slice(start, css.indexOf("\n}", start));
    assert.match(block, /var\(--motion-duration/);
    assert.match(block, /var\(--motion-ease/);
    assert.match(
      block,
      /@media \(prefers-reduced-motion: reduce\) \{ (animation: none|transition-property: none); \}/,
    );
    assert.doesNotMatch(block, /\d+m?s\b(?![^(]*\))|ease-out|ease-in\b/);
  }
});
