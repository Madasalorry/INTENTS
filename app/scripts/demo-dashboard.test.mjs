// The events CSV (src/lib/intents-dashboard.ts) matches the raw rows. The dashboard figures are tested
// in dashboard-metrics.test.mjs.
import assert from "node:assert/strict";
import { test } from "node:test";
import { eventsCsv } from "../src/lib/intents-dashboard.ts";

const T0 = Date.parse("2026-10-30T10:00:00Z");
const at = (min) => new Date(T0 + min * 60000).toISOString();

test("CSV has one line per event, quotes JSON, and blocks spreadsheet formulas", () => {
  const rows = [
    { id: "e1", name: "sign_in", user_id: "u1", created_at: at(0), props: { method: "sign_in" } },
    { id: "e2", name: "=cmd", user_id: null, created_at: new Date(T0), props: {} },
  ];
  const lines = eventsCsv(rows).trim().split("\n");
  assert.equal(lines.length, 3);
  assert.equal(lines[0], "id,created_at,name,user_id,subject_id,props,synthetic,seq,session_id,account_type");
  assert.equal(lines[1], `e1,${at(0)},sign_in,u1,u1,"{""method"":""sign_in""}",false,,,real`);
  assert.ok(lines[2].includes(",'=cmd,"));
});
