// docs/14: ties on compatibility are broken by time, newest first (profile updated time in Discover,
// interest created time in the Inbox). The comparison must be between moments, not between text.
import assert from "node:assert/strict";
import { test } from "node:test";
import { newestFirst } from "../src/lib/intents-score.ts";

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
