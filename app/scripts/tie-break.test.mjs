// docs/14: ties on compatibility are broken by time, newest first (profile updated time in Discover,
// interest created time in the Inbox). The comparison must be between moments, not between text.
import assert from "node:assert/strict";
import { test } from "node:test";
import { newestFirst, timeValue } from "../src/lib/intents-score.ts";

test("newest first compares moments, so a date whose text sorts later is still older", () => {
  const now = new Date("2026-11-01T12:00:00Z"); // Sunday
  const older = new Date("2026-10-28T12:00:00Z"); // Wednesday: "Wed" sorts after "Sun" as text
  assert.ok(String(older) > String(now), "the premise: as text the older date looks newer");
  assert.ok(newestFirst(now, older) < 0, "the newer one sorts first");
  assert.ok(newestFirst(older, now) > 0);
  assert.equal(newestFirst(now, new Date(now)), 0);
});

test("works on Date objects and on ISO strings, and orders a list newest first", () => {
  const rows = ["2026-10-28T12:00:00Z", new Date("2026-11-01T12:00:00Z"), "2026-09-30T08:00:00Z", new Date("2026-11-01T12:00:01Z")];
  const sorted = [...rows].sort(newestFirst).map((d) => new Date(d).toISOString());
  assert.deepEqual(sorted, ["2026-11-01T12:00:01.000Z", "2026-11-01T12:00:00.000Z", "2026-10-28T12:00:00.000Z", "2026-09-30T08:00:00.000Z"]);
});

// Edge cases (from Madasalorry/intents#51): driver-style strings, offsets, mixed inputs, bad values.
// The comparison this fix replaced, kept here to show the pairs below were really wrong before.
const oldTextCompare = (a, b) => String(b).localeCompare(String(a));
const order = (cmp, items) => [...items].sort((x, y) => cmp(x.at, y.at)).map((x) => x.id);

test("a Date object and strings give the same time", () => {
  const ms = Date.UTC(2026, 2, 2, 9, 0, 0);
  assert.equal(timeValue(new Date(ms)), ms);
  assert.equal(timeValue("2026-03-02T09:00:00.000Z"), ms);
  assert.equal(timeValue("2026-03-02 09:00:00+00"), ms);
  assert.equal(timeValue("2026-03-02 10:00:00+01"), ms);
});

test("missing and invalid values are the oldest possible", () => {
  for (const bad of [null, undefined, "", "not a date", new Date("nope")]) {
    assert.equal(timeValue(bad), Number.NEGATIVE_INFINITY);
    assert.equal(newestFirst(bad, "2020-01-01T00:00:00Z"), 1, "a real time ranks before a bad one");
    assert.equal(newestFirst("2020-01-01T00:00:00Z", bad), -1);
  }
  assert.equal(newestFirst(null, "x"), 0, "two bad values are a tie");
});

test("equal times are a tie, and the sort keeps the order it was given", () => {
  assert.equal(newestFirst(new Date("2026-03-02T09:00:00Z"), "2026-03-02 09:00:00+00"), 0);
  const items = [
    { id: "a", at: "2026-03-02T09:00:00.000Z" },
    { id: "b", at: new Date("2026-03-02T09:00:00Z") },
    { id: "c", at: "2026-03-02 09:00:00+00" },
  ];
  assert.deepEqual(order(newestFirst, items), ["a", "b", "c"]);
});

test("newest first for Date objects, ISO strings and driver-style strings", () => {
  const items = [
    { id: "old", at: new Date("2026-01-01T00:00:00Z") },
    { id: "new", at: "2026-03-02T00:00:00.000Z" },
    { id: "mid", at: "2026-02-01 12:00:00+00" },
    { id: "none", at: null },
  ];
  assert.deepEqual(order(newestFirst, items), ["new", "mid", "old", "none"]);
});

test("Date objects: a Monday in March beats a Sunday in February (text ranks 'Sun' above 'Mon')", () => {
  const items = [
    { id: "feb-sunday", at: new Date(2026, 1, 1, 12) }, // local Sunday
    { id: "mar-monday", at: new Date(2026, 2, 2, 12) }, // local Monday
  ];
  assert.deepEqual(order(newestFirst, items), ["mar-monday", "feb-sunday"]);
  assert.deepEqual(order(oldTextCompare, items), ["feb-sunday", "mar-monday"], "the old comparison got this wrong");
});

test("strings: a space-separated time and a T-separated time on the same day", () => {
  const items = [
    { id: "t-08", at: "2026-03-02T08:00:00.000Z" },
    { id: "space-09", at: "2026-03-02 09:00:00+00" },
  ];
  assert.deepEqual(order(newestFirst, items), ["space-09", "t-08"]);
  assert.deepEqual(order(oldTextCompare, items), ["t-08", "space-09"], "the old comparison got this wrong");
});

test("strings with different offsets are compared by the moment they name", () => {
  const items = [
    { id: "plus2-10h", at: "2026-03-02 10:00:00+02" }, // 08:00Z
    { id: "utc-09h", at: "2026-03-02 09:00:00+00" }, // 09:00Z
  ];
  assert.deepEqual(order(newestFirst, items), ["utc-09h", "plus2-10h"]);
  assert.deepEqual(order(oldTextCompare, items), ["plus2-10h", "utc-09h"], "the old comparison got this wrong");
});

test("mixed Date and string inputs, as the two query paths can return", () => {
  const items = [
    { id: "string-newer", at: "2026-03-03T00:00:00.000Z" },
    { id: "date-older", at: new Date("2026-03-02T23:59:59Z") },
  ];
  assert.deepEqual(order(newestFirst, items), ["string-newer", "date-older"]);
  assert.deepEqual(order(oldTextCompare, items), ["date-older", "string-newer"], "the old comparison got this wrong");
});

test("sorting on score first, then time, only reorders exact score ties", () => {
  const rows = [
    { id: "low-new", sort: 50, at: "2026-03-05T00:00:00Z" },
    { id: "tie-old", sort: 80, at: new Date("2026-01-01T00:00:00Z") },
    { id: "tie-new", sort: 80, at: new Date("2026-03-02T12:00:00Z") },
  ];
  const sorted = [...rows].sort((a, b) => b.sort - a.sort || newestFirst(a.at, b.at)).map((r) => r.id);
  assert.deepEqual(sorted, ["tie-new", "tie-old", "low-new"]);
});
