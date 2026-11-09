// The live You graph (owner decision 2026-11-09): your own tokens per UTC day, last 7 days, 0 to 10.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  allocationDays,
  fillAllocations,
  loadAllocations,
} from "../src/lib/intents-allocations.ts";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const read = (rel) => readFileSync(join(SRC, rel), "utf8");

test("seven UTC days, oldest first, today last", () => {
  const days = allocationDays(new Date("2026-11-09T23:59:00Z"));
  assert.equal(days.length, 7);
  assert.equal(days[0], "2026-11-03");
  assert.equal(days[6], "2026-11-09");
});

test("missing days are zero and values stay within 0..10", () => {
  const days = allocationDays(new Date("2026-11-09T12:00:00Z"));
  const out = fillAllocations(days, [
    { day: "2026-11-09", tokens: 4 },
    { day: "2026-11-05", tokens: 99 },
  ]);
  assert.deepEqual(out, [0, 0, 10, 0, 0, 0, 4]);
});

test("the query only reads the given sender and returns the limit as max", async () => {
  let seen;
  const res = await loadAllocations(
    async (text, params) => {
      seen = { text, params };
      return [];
    },
    "u1",
    new Date("2026-11-09T00:00:00Z"),
  );
  assert.deepEqual(res, { tokens: [0, 0, 0, 0, 0, 0, 0], max: 10 });
  assert.equal(seen.params[0], "u1");
  assert.match(seen.text, /sender_id = \$1/);
});

test("the server function takes no input; the graph has no totals or banned words", () => {
  const fns = read("lib/intents.functions.ts");
  const block = fns.slice(
    fns.indexOf("export const listAllocations"),
    fns.indexOf("export const listMatches"),
  );
  assert.match(block, /authMiddleware/);
  assert.doesNotMatch(block, /inputValidator|data\./);
  const ui = read("components/screens/allocations.tsx").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(ui, /Spent|total|level/i);
  assert.match(read("lib/copy.ts"), /allocationsTitle: "Recent intent allocations"/);
});
