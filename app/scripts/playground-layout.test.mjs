// Module order helpers for the design playground (src/lib/playground/layout-logic.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  LAYOUT_IDS,
  gapToIndex,
  isComplete,
  isOverlay,
  moveBy,
  normalise,
  orderNotes,
  renderedOrder,
  reorder,
  visibleOrder,
} from "../src/lib/playground/layout-logic.ts";

const DEFAULTS = [
  { id: "photo", visible: true },
  { id: "nameAge", visible: true, placement: "overlay" },
  { id: "location", visible: true, placement: "overlay" },
  { id: "bio", visible: true },
  { id: "intent", visible: true, look: "text" },
  { id: "interests", visible: true, look: "text" },
  { id: "details", visible: true },
  { id: "prompts", visible: true },
  { id: "interestBadge", visible: true, look: "pill" },
];

const ids = (list) => list.map((m) => m.id);
const withEdit = (id, patch) => DEFAULTS.map((m) => (m.id === id ? { ...m, ...patch } : m));

test("reorder puts the module at its final index and never mutates the input", () => {
  const before = ids(DEFAULTS);
  const next = reorder(DEFAULTS, "bio", 0);
  assert.deepEqual(ids(next).slice(0, 3), ["bio", "photo", "nameAge"]);
  assert.deepEqual(ids(DEFAULTS), before);
  assert.equal(next.length, DEFAULTS.length);
});

test("reorder clamps the index and returns the same array when nothing moves", () => {
  assert.equal(ids(reorder(DEFAULTS, "photo", 99)).at(-1), "photo");
  assert.equal(ids(reorder(DEFAULTS, "prompts", -5))[0], "prompts");
  assert.equal(reorder(DEFAULTS, "photo", 0), DEFAULTS);
  assert.equal(reorder(DEFAULTS, "nope", 2), DEFAULTS);
  assert.equal(reorder(DEFAULTS, "photo", Number.NaN), DEFAULTS);
});

test("moveBy moves up and down and stops at the ends", () => {
  assert.deepEqual(ids(moveBy(DEFAULTS, "bio", -1)).slice(0, 4), [
    "photo",
    "nameAge",
    "bio",
    "location",
  ]);
  assert.equal(ids(moveBy(DEFAULTS, "photo", 1))[1], "photo");
  assert.equal(moveBy(DEFAULTS, "photo", -1), DEFAULTS);
  assert.equal(moveBy(DEFAULTS, "interestBadge", 1), DEFAULTS);
});

test("gapToIndex turns a drop gap into a final index", () => {
  assert.equal(gapToIndex(2, 0), 0);
  assert.equal(gapToIndex(2, 2), 2);
  assert.equal(gapToIndex(2, 3), 2);
  assert.equal(gapToIndex(2, 4), 3);
  assert.equal(gapToIndex(0, 9), 8);
});

test("visibleOrder lists only visible modules, in order", () => {
  const list = withEdit("location", { visible: false });
  assert.deepEqual(
    visibleOrder(list),
    ids(list).filter((id) => id !== "location"),
  );
});

test("isOverlay is true only for name and location on a shown photo with overlay placement", () => {
  assert.equal(isOverlay({ id: "nameAge", visible: true, placement: "overlay" }), true);
  assert.equal(isOverlay({ id: "location", visible: true }), true);
  assert.equal(isOverlay({ id: "nameAge", visible: true, placement: "flow" }), false);
  assert.equal(isOverlay({ id: "nameAge", visible: true, placement: "overlay" }, false), false);
  assert.equal(isOverlay({ id: "bio", visible: true, placement: "overlay" }), false);
  assert.equal(isOverlay({ id: "photo", visible: true }), false);
});

test("renderedOrder puts overlay modules right after the photo, wherever their rows are", () => {
  const moved = reorder(DEFAULTS, "bio", 1);
  assert.deepEqual(renderedOrder(moved), renderedOrder(DEFAULTS));
  assert.deepEqual(renderedOrder(DEFAULTS).slice(0, 3), ["photo", "nameAge", "location"]);
  const flow = withEdit("nameAge", { placement: "flow" });
  assert.deepEqual(renderedOrder(flow).slice(0, 4), ["photo", "location", "nameAge", "bio"]);
  const noPhoto = withEdit("photo", { visible: false });
  assert.deepEqual(renderedOrder(noPhoto).slice(0, 3), ["nameAge", "location", "bio"]);
});

test("normalise makes the list complete, drops repeats and unknown ids", () => {
  const messy = [
    DEFAULTS[3],
    { id: "bio", visible: false },
    { id: "mystery", visible: true },
    DEFAULTS[0],
  ];
  const out = normalise(messy, DEFAULTS);
  assert.deepEqual(ids(out).slice(0, 2), ["bio", "photo"]);
  assert.equal(out[0].visible, true);
  assert.equal(out.length, LAYOUT_IDS.length);
  assert.equal(new Set(ids(out)).size, LAYOUT_IDS.length);
  assert.equal(out.find((m) => m.id === "nameAge").placement, "overlay");
  assert.equal(isComplete(out), true);
  assert.equal(isComplete(messy), false);
  assert.deepEqual(ids(normalise([])), LAYOUT_IDS);
  assert.equal(normalise(DEFAULTS, DEFAULTS).length, 9);
});

test("the default layout gives only the quiet hints", () => {
  const notes = orderNotes(DEFAULTS);
  const keys = notes.map((n) => n.id);
  assert.ok(keys.includes("overlay"));
  assert.ok(keys.includes("badge-inbox"));
  assert.ok(!keys.includes("badge-first"));
  assert.ok(!keys.includes("photo-not-first"));
});

test("a badge listed above the photo, name and bio is called out", () => {
  const list = reorder(DEFAULTS, "interestBadge", 0);
  const note = orderNotes(list).find((n) => n.id === "badge-first");
  assert.ok(note, "expected a badge-first note");
  assert.match(note.text, /interest badge is listed above the photo, name and age and bio/);
  assert.ok(orderNotes(list).some((n) => n.id === "photo-not-first"));
});

test("hidden modules do not trigger hints and an empty card is explained", () => {
  const hiddenBadge = withEdit("interestBadge", { visible: false });
  assert.ok(
    !orderNotes(reorder(hiddenBadge, "interestBadge", 0)).some((n) => n.id === "badge-first"),
  );
  const none = DEFAULTS.map((m) => ({ ...m, visible: false }));
  assert.deepEqual(
    orderNotes(none).map((n) => n.id),
    ["empty"],
  );
});

test("name and location follow the list when the photo is hidden", () => {
  const notes = orderNotes(withEdit("photo", { visible: false }));
  assert.ok(notes.some((n) => n.id === "overlay-no-photo"));
  assert.ok(!notes.some((n) => n.id === "overlay"));
});
