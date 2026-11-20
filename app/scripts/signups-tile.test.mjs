// The dashboard's "New sign-ups, last N hours" tile: counts sign-ups only (not sign-ins, not completed
// profiles), counted back from now regardless of the date window.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { COPY, t } from "../src/lib/copy.ts";
import { buildDashboard, defaultFilters, filtersToParams, flattenMetrics, metricsCsv, parseFilters } from "../src/lib/intents-metrics.ts";
import { DEFAULT_SIGNUP_HOURS, MAX_SIGNUP_HOURS, countBetaSignups, countRecentSignups } from "../src/lib/intents-signups.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const NOW = new Date("2026-11-04T12:00:00Z");
const ago = (hours) => new Date(NOW.getTime() - hours * 3_600_000).toISOString();

async function freshDb() {
  const db = new PGlite();
  for (const file of readdirSync(join(ROOT, "migrations")).filter((f) => f.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(ROOT, "migrations", file), "utf8"));
  }
  const query = async (text, params = []) => (await db.query(text, params)).rows;
  const add = (name, createdAt, props = {}) =>
    query(`insert into events (id, name, user_id, props, created_at) values ($1, $2, $3, $4::jsonb, $5)`, [`evt-${crypto.randomUUID()}`, name, props.user_id ?? null, JSON.stringify(props), createdAt]);
  return { db, query, add };
}

test("counts sign-ups in the last N hours and nothing else", async () => {
  const { db, query, add } = await freshDb();
  await add("sign_in", ago(0.5), { user_id: "u1", method: "sign_up" });
  await add("sign_in", ago(11.9), { user_id: "u2", method: "sign_up" });
  await add("sign_in", ago(12.1), { user_id: "u3", method: "sign_up" }); // just outside 12 hours
  await add("sign_in", ago(1), { user_id: "u4", method: "sign_in" }); // an existing person signing in
  await add("sign_in_failed", ago(1), { method: "sign_up", reason: "not_allowed" }); // a refused sign-up
  await add("onboarding_completed", ago(1), { user_id: "u5" }); // a finished profile is not a sign-up
  await add("session_start", ago(1), { user_id: "u6" });
  assert.equal(await countRecentSignups(query, 12, NOW), 2);
  assert.equal(await countRecentSignups(query, 1, NOW), 1);
  assert.equal(await countRecentSignups(query, 24, NOW), 3);
  assert.equal(await countRecentSignups(query, 168, NOW), 3);
  assert.equal(await countRecentSignups(query, 12, new Date(NOW.getTime() - 2 * 86_400_000)), 0, "nothing in the window before they happened");
  await db.close();
});

test("the hours filter defaults to 12, clamps to 1..168, and round trips", () => {
  assert.equal(DEFAULT_SIGNUP_HOURS, 12);
  assert.equal(parseFilters({}, NOW).hours, 12);
  assert.equal(parseFilters({ hours: "6" }, NOW).hours, 6);
  assert.equal(parseFilters({ hours: "500" }, NOW).hours, MAX_SIGNUP_HOURS);
  for (const bad of ["0", "-3", "abc", "2.5", ""]) assert.equal(parseFilters({ hours: bad }, NOW).hours, 12, bad);
  const f = parseFilters({ hours: "24" }, NOW);
  assert.equal(filtersToParams(f, NOW).get("hours"), "24");
  assert.equal(filtersToParams(defaultFilters(NOW), NOW).get("hours"), null, "the default is left out of the URL");
  assert.equal(parseFilters(filtersToParams(f, NOW), NOW).hours, 24);
});

test("the tile is in Activity, says its hours, ignores the date window, and reaches the metrics CSV", () => {
  const base = { events: [], seeds: [], testers: [], profiles: [], integrity: null, now: NOW };
  const far = { ...defaultFilters(NOW), from: "2020-01-01", to: "2020-01-02", hours: 6 };
  const d = buildDashboard({ ...base, filters: far, recentSignups: { hours: 6, count: 3 } });
  const tile = d.sections.find((s) => s.id === "1").metrics.find((m) => m.id === "new_signups");
  assert.deepEqual([tile.value, tile.kind, tile.vars], [3, "observed", { n: 6 }]);
  assert.equal(t("dashMNewSignups", tile.vars), "New sign-ups, last 6 hours");
  assert.ok(flattenMetrics(d).some((x) => x.metric === "new_signups"));
  assert.ok(metricsCsv(d).split("\n").some((l) => l.startsWith("1,new_signups,observed,,,,3,count,")));
  // Without the count (for example an old caller) there is no tile rather than a wrong one.
  const none = buildDashboard({ ...base, filters: defaultFilters(NOW) });
  assert.equal(none.sections.find((s) => s.id === "1").metrics.some((m) => m.id === "new_signups"), false);
  assert.ok("dashMNewSignups" in COPY.standard && "dashFilterHours" in COPY.standard);
});

test("the loader counts from now and the page shows the filter and the hours in the label", () => {
  const server = readFileSync(join(ROOT, "src/lib/dashboard.server.ts"), "utf8");
  assert.ok(server.includes("countRecentSignups(sql.query.bind(sql), filters.hours, now)"));
  const page = readFileSync(join(ROOT, "src/routes/admin/analytics.tsx"), "utf8");
  assert.ok(page.includes("label(m.label, m.vars)") && page.includes('t("dashFilterHours")'));
});

test("beta sign-ups count distinct accounts over the whole beta, ignoring windows and sign-ins", async () => {
  const { db, query, add } = await freshDb();
  await add("sign_in", ago(1), { user_id: "u1", method: "sign_up" });
  await add("sign_in", ago(5000), { user_id: "u2", method: "sign_up" });
  await add("sign_in", ago(2), { user_id: "u2", method: "sign_up" }); // same account twice
  await add("sign_in", ago(1), { user_id: "u3", method: "sign_in" });
  assert.equal(await countBetaSignups(query), 2);
  await db.close();
});

test("the tester count behind thresholds comes from beta sign-ups when given", () => {
  const input = { events: [], seeds: [], testers: [], profiles: [], filters: defaultFilters(), now: NOW };
  const few = flattenMetrics(buildDashboard({ ...input, betaSignups: 3 }));
  const many = flattenMetrics(buildDashboard({ ...input, betaSignups: 12 }));
  const get = (rows) => rows.find((r) => r.metric === "testers")?.m.value;
  assert.equal(get(few), 3);
  assert.equal(get(many), 12);
});

test("the Testers tile's explanation matches how it is counted (sign-ups over the whole beta)", async () => {
  const { readFileSync } = await import("node:fs");
  const { join, dirname } = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const copy = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../src/lib/copy.ts"), "utf8");
  // The wording may be wrapped onto the next line, so take the key's line and the one after it.
  const lines = copy.split("\n");
  const at = lines.findIndex((l) => l.includes("dashEqTesters:"));
  assert.ok(at >= 0, "dashEqTesters exists");
  const line = `${lines[at]} ${lines[at + 1] ?? ""}`;
  assert.match(line, /signed up during the whole beta/);
  assert.doesNotMatch(line, /at least one event in the window/);
});
