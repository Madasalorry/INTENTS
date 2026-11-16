// A full-screen photo viewer for any profile's photos (components/ui/photo-viewer.tsx), reached
// by tapping a photo. Swipe left/right or tap edges to page; the bottom action area is whatever
// the screen already does (Express interest / Not for me, or nothing on your own Preview tab).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { decidePage, lockAxis, rubberBand, PHOTO_SWIPE } from "../src/lib/photo-swipe.ts";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const read = (rel) => readFileSync(join(SRC, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

test("lockAxis: undefined under the slop, then x or y by the steeper direction", () => {
  assert.equal(lockAxis(2, 2), undefined);
  assert.equal(lockAxis(20, 1), "x");
  assert.equal(lockAxis(1, 20), "y");
  assert.equal(lockAxis(12, 11), "y", "close to 1:1 favours the scroll, per lockRatio");
});

test("rubberBand: full movement with a target ahead, resisted with none", () => {
  assert.equal(rubberBand(50, true), 50);
  assert.equal(rubberBand(50, false), 50 * PHOTO_SWIPE.rubber);
  assert.equal(rubberBand(-40, false), -40 * PHOTO_SWIPE.rubber);
});

test("decidePage: commits past a quarter of the width, on a flick, never past an end, snaps back otherwise", () => {
  const base = { width: 300, canPrevious: true, canNext: true };
  assert.equal(decidePage({ ...base, dx: -80, velocityPxPerMs: 0 }), "next");
  assert.equal(decidePage({ ...base, dx: 80, velocityPxPerMs: 0 }), "previous");
  assert.equal(decidePage({ ...base, dx: -40, velocityPxPerMs: 0 }), "stay", "too short, too slow");
  assert.equal(
    decidePage({ ...base, dx: -45, velocityPxPerMs: -0.6 }),
    "next",
    "a flick, short drag",
  );
  assert.equal(
    decidePage({ ...base, dx: -90, velocityPxPerMs: 0, canNext: false }),
    "stay",
    "no next photo",
  );
  assert.equal(
    decidePage({ ...base, dx: 90, velocityPxPerMs: 0, canPrevious: false }),
    "stay",
    "no previous photo",
  );
  assert.equal(decidePage({ ...base, dx: 0, velocityPxPerMs: 0 }), "stay");
});

test("the viewer is plain chrome: no motion import, no product wording baked in, close and index are props", () => {
  const viewer = strip(read("components/ui/photo-viewer.tsx"));
  assert.doesNotMatch(viewer, /from "motion\/react"|framer-motion/);
  assert.doesNotMatch(viewer, /Express interest|Not for me/i, "wording is never hardcoded here");
  assert.match(viewer, /Dialog\.Root/);
  assert.match(viewer, /closeLabel/);
  assert.match(viewer, /positionLabel/);
  assert.match(viewer, /min-h-11 min-w-11/, "44px close target");
  assert.match(viewer, /aria-live="polite"/);
});

test("the viewer announces only after a real page change, never on open", () => {
  const viewer = strip(read("components/ui/photo-viewer.tsx"));
  const start = viewer.indexOf('useState("")');
  assert.ok(start > 0, "announce starts empty");
  assert.doesNotMatch(viewer.slice(0, viewer.indexOf("const go =")), /setAnnounce\(/);
});

test("exported from the kit, new copy keys exist", () => {
  assert.match(read("components/ui/index.ts"), /export \* from ".\/photo-viewer";/);
  const copy = read("lib/copy.ts");
  for (const k of [
    "photoViewerOpen",
    "photoViewerClose",
    "photoViewerPosition",
    "photoViewerPrevious",
    "photoViewerNext",
  ]) {
    assert.match(copy, new RegExp(`${k}: "`));
  }
});

test("Gallery stays non-interactive unless given onPhotoTap (the You Edit tab's own photo list is untouched)", () => {
  const profile = strip(read("components/screens/profile.tsx"));
  const gallery = profile.slice(
    profile.indexOf("export function Gallery"),
    profile.indexOf("export type PublicProfileProps"),
  );
  assert.match(gallery, /onPhotoTap\?:/);
  assert.match(gallery, /onPhotoTap \? \(/);
});

test("ProfileCardView: the same action area (Express interest / note / Not for me, same order) feeds both the card and the viewer, and closes it", () => {
  const profile = strip(read("components/screens/profile.tsx"));
  const body = profile.slice(profile.indexOf("export function ProfileCardView"));
  assert.match(body, /const actionArea = \(/);
  assert.match(body, /\{actionArea\}/);
  assert.match(body, /actions=\{actionArea\}/);
  assert.match(body, /setViewerIndex\(null\)/);
  assert.match(body, /<PhotoViewer/);
  // Order preserved: action/sent-message, then note, then the pass button (not gated on interestSent).
  const order = [body.indexOf("openChat"), body.indexOf("{note &&"), body.indexOf("notForMe")];
  assert.ok(
    order[0] < order[1] && order[1] < order[2],
    "action, note, then Not for me, in that order",
  );
  assert.match(body, /\{!matchId &&[\s\S]{0,250}notForMe/);
});

test("You's Preview tab wires the viewer with no action area (nothing to express interest in on yourself)", () => {
  const you = strip(read("components/screens/you.tsx"));
  assert.match(you, /onPhotoTap=\{setViewerIndex\}/);
  const viewerCall = you.slice(
    you.indexOf("<PhotoViewer"),
    you.indexOf("/>", you.indexOf("<PhotoViewer")),
  );
  assert.doesNotMatch(viewerCall, /actions=/);
});
