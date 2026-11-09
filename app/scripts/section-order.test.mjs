// The order of the draggable sections on a playground redesign screen: saved orders can be missing,
// stale or partial, and a screen must always get every current section exactly once. Pure code only.
import assert from "node:assert/strict";
import { test } from "node:test";
import { isDefaultOrder, moveId, resolveOrder, sectionKey } from "../src/lib/playground/section-order.ts";

const DEFAULT = ["ring", "card", "level", "chart"];

test("the key joins the screen and the variation", () => {
  assert.equal(sectionKey("landing", "A"), "landing:A");
  assert.notEqual(sectionKey("landing", "A"), sectionKey("landing", "B"));
});

test("nothing saved gives the default order", () => {
  assert.deepEqual(resolveOrder(DEFAULT, undefined), DEFAULT);
  assert.deepEqual(resolveOrder(DEFAULT, []), DEFAULT);
});

test("a full saved order is kept", () => {
  assert.deepEqual(resolveOrder(DEFAULT, ["chart", "card", "ring", "level"]), ["chart", "card", "ring", "level"]);
});

test("a stale id is dropped, a duplicate is dropped, and a missing section is added in its default place", () => {
  assert.deepEqual(resolveOrder(DEFAULT, ["gone", "level", "level", "ring"]), ["level", "ring", "card", "chart"]);
});

test("every current id appears exactly once, whatever was saved", () => {
  for (const saved of [["x"], ["chart"], ["chart", "chart", "ring"], DEFAULT.slice().reverse(), ["a", "b", "c"]]) {
    const out = resolveOrder(DEFAULT, saved);
    assert.deepEqual([...out].sort(), [...DEFAULT].sort(), JSON.stringify(saved));
  }
});

test("moving up and down swaps with the neighbour and stops at the ends", () => {
  assert.deepEqual(moveId(DEFAULT, "card", -1), ["card", "ring", "level", "chart"]);
  assert.deepEqual(moveId(DEFAULT, "card", 1), ["ring", "level", "card", "chart"]);
  assert.deepEqual(moveId(DEFAULT, "ring", -1), DEFAULT, "first stays first");
  assert.deepEqual(moveId(DEFAULT, "chart", 1), DEFAULT, "last stays last");
  assert.deepEqual(moveId(DEFAULT, "nope", 1), DEFAULT, "an unknown id changes nothing");
});

test("moving does not change the list it was given", () => {
  const input = [...DEFAULT];
  moveId(input, "ring", 1);
  assert.deepEqual(input, DEFAULT);
});

test("the default order is recognised", () => {
  assert.equal(isDefaultOrder(DEFAULT, [...DEFAULT]), true);
  assert.equal(isDefaultOrder(DEFAULT, moveId(DEFAULT, "ring", 1)), false);
  assert.equal(isDefaultOrder(DEFAULT, ["ring"]), false);
});
