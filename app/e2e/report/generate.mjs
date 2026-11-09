#!/usr/bin/env node
/**
 * Builds the testing report from Playwright's JSON results:
 *   e2e/.out/REPORT.md      human-readable report
 *   e2e/.out/results.json   the same facts for tools
 * Reads results-main.json and results-audit.json written by e2e/run.mjs.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { execSync } from "node:child_process";
import { APP_ROOT, BASE_URL, databaseUrl } from "../lib/config.mjs";

const OUT = join(APP_ROOT, "e2e", ".out");
// eslint-disable-next-line no-control-regex -- strips terminal colour codes
const strip = (s = "") => s.replace(/\u001b\[[0-9;]*m/g, "");

// ---------------------------------------------------------------- read results
const tests = [];
const startTimes = [];
let durationMs = 0;
for (const tag of ["main", "audit"]) {
  const file = join(OUT, `results-${tag}.json`);
  if (!existsSync(file)) continue;
  const json = JSON.parse(readFileSync(file, "utf8"));
  durationMs += json.stats?.duration ?? 0;
  if (json.stats?.startTime) startTimes.push(json.stats.startTime);
  const walk = (suite, titles) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        const results = t.results ?? [];
        const last = results.at(-1) ?? {};
        const status = t.status === "skipped" ? "skipped" : t.status === "flaky" ? "flaky" : t.status === "expected" ? "passed" : "failed";
        tests.push({
          id: `${t.projectName}:${spec.file}:${spec.line}`,
          project: t.projectName,
          file: spec.file,
          line: spec.line,
          title: [...titles, spec.title].join(" › "),
          status,
          durationMs: results.reduce((n, r) => n + (r.duration ?? 0), 0),
          errors: (last.errors ?? []).map((e) => ({ message: strip(e.message), location: e.location })),
          annotations: t.annotations ?? [],
          attachments: (last.attachments ?? []).filter((a) => a.path).map((a) => ({ name: a.name, path: a.path.replace(`${APP_ROOT}/`, "") })),
        });
      }
    }
    for (const child of suite.suites ?? []) walk(child, child.title && !/\.spec\.ts$/.test(child.title) ? [...titles, child.title] : titles);
  };
  for (const s of json.suites ?? []) walk(s, []);
}

// ---------------------------------------------------------------- classify
// Critical: a failure that could cost, hide or leak a person's tokens, matches, privacy or access.
// Non-critical: ordering details, wording, analytics timing and similar. Overrides win over keywords.
const CRITICAL = /cost|balance|spen[dt]|cap\b|refund|expir|match|dismiss|badge|privacy|never hold|sign-?in|allowlist|unauthor|401|409|token|duplicat|exactly once|attribut|session|leak|no cost/i;
const OVERRIDES = [
  [/tie|updated profile|newest interest/i, "non-critical"],
  [/search and filtering|filtered-out|view events/i, "non-critical"],
];
const severity = (t) => {
  for (const [re, level] of OVERRIDES) if (re.test(t.title)) return level;
  return CRITICAL.test(t.title) ? "critical" : "non-critical";
};
const isAnalytics = (t) => /analytics|event|recorded|attribut|timestamp|session/i.test(t.title) || t.errors.some((e) => /event|session_id|created_at|timestamp/i.test(e.message));
const isDatabase = (t) => /database|consistency|token accounts|constraint|interest's cost|pending interest|matches agree|balance equals/i.test(t.title);

// What to do about a known failure signature.
const RECOMMEND = [
  [/tie-break|updated now must come|created now must come/i, "Tie-breaks compare dates as text. In `listDiscover` and `listInbox` (src/lib/intents.functions.ts) the sort uses `String(b.updated_at).localeCompare(String(a.updated_at))` (and the same with `created_at`). The database driver returns Date objects, so `String(date)` begins with the weekday name and sorts alphabetically, not by time. Compare `new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()` instead. This changes only the order of people with exactly equal compatibility, which docs/14 already specifies as newest first, so it needs no product decision."],
];

for (const t of tests) {
  t.severity = t.status === "failed" ? severity(t) : null;
  t.recommendation = t.status === "failed" ? RECOMMEND.find(([re]) => re.test(t.title + t.errors.map((e) => e.message).join(" ")))?.[1] ?? null : null;
}

const OBS_RECOMMEND = [
  [/match_created has no user_id/i, "Add `user_id` (or `subject_id` and `account_type`) to `match_created`, for example the person who completed the match, so per-person queries and the real/demo/sample split include it. Event schema change: owner decision."],
  [/message_sent events carry no session_id/i, "Pass the session id when recording `message_sent` (as other server events do via `emit`)."],
  [/REST|api\/v1\/interests/i, "If /api/v1/interests is used by anything other than tests, pass the session id and `list`/`position` through to `allocateInterest`, or document that REST sends are outside session analytics."],
  [/CHECK constraint on balance/i, "Add `CHECK (balance >= 0)` and `CHECK (daily_spend between 0 and 10)` to `token_accounts` in a new numbered migration (defence in depth; the allocation code already enforces both)."],
  [/created_at runs backwards/i, "Use `clock_timestamp()` for `events.created_at`, or tell anyone building analytics to order by `seq`. Not a product-rule change."],
  [/Events written by an autonomous profile carry no session_id/i, "No change needed: a fictional profile has no session. Noted so a group-by-session query is not misread."],
  [/Receiving-side events performed by an autonomous profile/i, "Let `isSyntheticEvent` (and the dashboard) look at `subject_id` / `account_type` for receiving-side events, so a bot's `interest_reciprocated` and `interest_dismissed` are set apart like its other events. Analytics-only change; no product rule involved."],
  [/include test data" switched on, the tester-to-tester funnel/i, "Split the tester-to-tester funnel by the sender's account type as well as the recipient's (`toTester` in src/lib/intents-metrics.ts), or label the funnel as including bot openings when test data is on. The default view is already correct."],
  [/Session end is not an event/i, "No change needed; recorded so readers of session-length figures know how an end is derived."],
];

const observations = new Map();
for (const t of tests) {
  for (const a of t.annotations) {
    if (!a.type?.startsWith("observation:")) continue;
    const kind = a.type.split(":")[1];
    const key = `${kind}|${a.description}`;
    const o = observations.get(key) ?? { kind, description: a.description, tests: [], recommendation: OBS_RECOMMEND.find(([re]) => re.test(a.description))?.[1] ?? "" };
    o.tests.push(t.title);
    observations.set(key, o);
  }
}
const skipped = tests.filter((t) => t.status === "skipped").map((t) => ({ title: t.title, reason: t.annotations.find((a) => a.type === "skip")?.description ?? "(no reason recorded)" }));

// ---------------------------------------------------------------- summarise
const count = (f) => tests.filter(f).length;
const summary = {
  total: tests.length,
  passed: count((t) => t.status === "passed"),
  failed: count((t) => t.status === "failed"),
  skipped: count((t) => t.status === "skipped"),
  flaky: count((t) => t.status === "flaky"),
};
const projects = [...new Set(tests.map((t) => t.project))];
const byProject = Object.fromEntries(projects.map((p) => [p, ["passed", "failed", "skipped", "flaky"].reduce((o, s) => ({ ...o, [s]: count((t) => t.project === p && t.status === s) }), { total: count((t) => t.project === p) })]));
const failures = tests.filter((t) => t.status === "failed");
const critical = failures.filter((t) => t.severity === "critical");
const nonCritical = failures.filter((t) => t.severity === "non-critical");
const analyticsIssues = failures.filter(isAnalytics);
const databaseIssues = failures.filter(isDatabase);

let commit = "unknown";
try { commit = execSync("git rev-parse --short HEAD", { cwd: APP_ROOT }).toString().trim(); } catch { /* not a git checkout */ }
const dbName = (() => { try { const u = new URL(databaseUrl()); return `${u.hostname}:${u.port}${u.pathname}`; } catch { return "unknown"; } })();
const mode = existsSync(join(OUT, "server.log")) && /vite dev|Local:\s+http/.test(readFileSync(join(OUT, "server.log"), "utf8")) && !/preview/i.test(readFileSync(join(OUT, "server.log"), "utf8")) ? "dev server" : "production build";

// ---------------------------------------------------------------- write
const short = (m, n = 14) => m.split("\n").map((l) => l.trimEnd()).filter(Boolean).slice(0, n).join("\n");
const fmtErr = (t) => t.errors.map((e) => short(e.message)).join("\n---\n");
const pick = (message, re) => (message.match(re) ?? [])[1]?.trim();
function expectedActual(t) {
  const m = t.errors.map((e) => e.message).join("\n");
  // The test's own wording says what was expected; Playwright's Expected/Received lines give the values.
  const headline = (m.split("\n").find((l) => l.trim()) ?? "").replace(/^Error:\s*/, "").trim();
  const expected = pick(m, /Expected(?: pattern| length)?:\s*(.+)/);
  const received = pick(m, /Received(?: string| length)?:\s*(.+)/);
  return {
    expected: headline ? `${headline}${expected ? ` (expected value: ${expected})` : ""}` : expected ?? "(see the message below)",
    actual: received ?? "(see the message below)",
  };
}

const L = [];
L.push(`# INTENTS end-to-end test report`);
L.push("");
L.push(`Run: ${new Date(startTimes[0] ?? Date.now()).toISOString()} · ${(durationMs / 1000).toFixed(0)} s of test time · app: ${mode} at ${BASE_URL} · commit ${commit}`);
L.push(`Database: ${dbName} (throwaway test database; wiped and rebuilt at the start of every run). Nothing here touches the demo or production database.`);
L.push("");
L.push(`## Result`);
L.push("");
L.push(`| Total | Passed | Failed | Skipped | Flaky |`);
L.push(`|---:|---:|---:|---:|---:|`);
L.push(`| ${summary.total} | ${summary.passed} | ${summary.failed} | ${summary.skipped} | ${summary.flaky} |`);
L.push("");
L.push(`| Project | What it covers | Total | Passed | Failed | Skipped |`);
L.push(`|---|---|---:|---:|---:|---:|`);
const WHAT = { backend: "allocation code on the real database, clock under test control", api: "the REST endpoint over HTTP", mechanics: "INTENTS rules against real behaviour", browser: "user journeys in a real browser, two people at a time", audit: "every row and every event, after all journeys" };
for (const p of projects) L.push(`| ${p} | ${WHAT[p] ?? ""} | ${byProject[p].total} | ${byProject[p].passed} | ${byProject[p].failed} | ${byProject[p].skipped} |`);
L.push("");
L.push(failures.length === 0 ? `**All executed tests passed.**` : `**${failures.length} test(s) failed: ${critical.length} critical, ${nonCritical.length} non-critical.**`);
L.push("");

L.push(`## Defects`);
L.push("");
const defectBlock = (title, list) => {
  L.push(`### ${title} (${list.length})`);
  L.push("");
  if (!list.length) { L.push("None."); L.push(""); return; }
  for (const t of list) {
    const ea = expectedActual(t);
    L.push(`#### ${t.title}`);
    L.push(`- **Test:** \`${t.file}:${t.line}\` (${t.project})`);
    L.push(`- **Expected:** ${ea.expected}`);
    L.push(`- **Actual:** ${ea.actual}`);
    if (t.attachments.length) L.push(`- **Evidence:** ${t.attachments.map((a) => `\`${a.path}\``).join(", ")}  (open a trace with \`npx playwright show-trace <path>\`)`);
    if (t.recommendation) L.push(`- **Recommended correction:** ${t.recommendation}`);
    L.push("");
    L.push("```");
    L.push(fmtErr(t));
    L.push("```");
    L.push("");
  }
};
defectBlock("Critical defects", critical);
defectBlock("Non-critical defects", nonCritical);
L.push(`How severity is decided: a failed test whose subject is tokens, costs, balances, the daily cap, refunds, expiry, matches, dismissals, badges, privacy, sign-in or attribution is *critical*; ordering details, wording and similar are *non-critical*. The rule is in \`e2e/report/generate.mjs\` (\`CRITICAL\`, \`OVERRIDES\`); adjust it there.`);
L.push("");

L.push(`## Analytics accuracy issues`);
L.push("");
const analyticsObs = [...observations.values()].filter((o) => o.kind === "analytics");
if (!analyticsIssues.length && !analyticsObs.length) L.push("None found.");
for (const t of analyticsIssues) L.push(`- **FAILED** — ${t.title}`);
for (const o of analyticsObs) L.push(`- **Observation** — ${o.description}${o.recommendation ? `\n  - Recommended: ${o.recommendation}` : ""}\n  - Seen in: ${[...new Set(o.tests)].join("; ")}`);
L.push("");

L.push(`## Database consistency issues`);
L.push("");
const dbObs = [...observations.values()].filter((o) => o.kind === "database");
if (!databaseIssues.length && !dbObs.length) L.push("None found.");
for (const t of databaseIssues) L.push(`- **FAILED** — ${t.title}`);
for (const o of dbObs) L.push(`- **Observation** — ${o.description}${o.recommendation ? `\n  - Recommended: ${o.recommendation}` : ""}`);
L.push("");

const otherObs = [...observations.values()].filter((o) => !["analytics", "database"].includes(o.kind));
if (otherObs.length) {
  L.push(`## Other observations`);
  L.push("");
  for (const o of otherObs) L.push(`- ${o.description}`);
  L.push("");
}

L.push(`## Skipped tests`);
L.push("");
if (!skipped.length) L.push("None.");
for (const s of skipped) L.push(`- ${s.title}\n  - Reason: ${s.reason}`);
L.push("");

L.push(`## Recommended corrections (all)`);
L.push("");
const recs = new Map();
for (const t of failures) if (t.recommendation) recs.set(t.recommendation, [...(recs.get(t.recommendation) ?? []), t.title]);
for (const o of observations.values()) if (o.recommendation && !/No change needed/.test(o.recommendation)) recs.set(o.recommendation, [...(recs.get(o.recommendation) ?? []), o.description.slice(0, 80)]);
if (!recs.size) L.push("None.");
let n = 1;
for (const [rec] of recs) L.push(`${n++}. ${rec}`);
L.push("");
L.push(`None of these has been applied: the suite reports, it never changes the application or its rules.`);
L.push("");

L.push(`## Every test`);
L.push("");
L.push(`| Status | Project | Test | Seconds |`);
L.push(`|---|---|---|---:|`);
const mark = { passed: "pass", failed: "**FAIL**", skipped: "skip", flaky: "flaky" };
for (const t of tests) L.push(`| ${mark[t.status]} | ${t.project} | ${t.title.replace(/\|/g, "\\|")} | ${(t.durationMs / 1000).toFixed(1)} |`);
L.push("");

writeFileSync(join(OUT, "REPORT.md"), L.join("\n"));
writeFileSync(
  join(OUT, "results.json"),
  JSON.stringify({ generatedAt: new Date().toISOString(), commit, mode, summary, byProject, defects: { critical: critical.map((t) => t.id), nonCritical: nonCritical.map((t) => t.id) }, observations: [...observations.values()], skipped, tests: tests.map(({ errors, ...rest }) => ({ ...rest, error: errors.map((e) => short(e.message, 8)).join("\n") })) }, null, 2),
);
console.log(`[e2e] ${summary.total} tests: ${summary.passed} passed, ${summary.failed} failed, ${summary.skipped} skipped${summary.flaky ? `, ${summary.flaky} flaky` : ""} (critical ${critical.length}, non-critical ${nonCritical.length})`);
