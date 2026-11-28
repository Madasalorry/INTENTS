#!/usr/bin/env node
/**
 * Captures e2e test failures and diagnostics, then updates e2e-failures.md
 *
 * Called after `npm run test:e2e` to:
 *   1. Parse Playwright JSON results
 *   2. Extract error messages, stack traces, and test context
 *   3. Identify failure patterns (new vs. recurring)
 *   4. Update the knowledge base with fresh findings
 *   5. Run compaction to deduplicate and prune stale entries
 *
 * The knowledge base is read before each test run so developers see known issues.
 */

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { APP_ROOT } from "./config.mjs";

const OUT = join(APP_ROOT, "e2e", ".out");
const KB_FILE = join(APP_ROOT, "docs", "e2e-failures.md");

/**
 * Parse a test failure into structured diagnostic info
 */
function parseFailure(test) {
  if (test.status !== "failed") return null;

  const errors = test.errors ?? [];
  const errorText = errors.map((e) => e.message).join("\n");

  // Extract key diagnostic signals
  const diagnostics = {
    test: test.title,
    project: test.project || test.projectName,
    file: test.file.replace(/^e2e\/specs\//, ""),
    duration: test.durationMs,
    errors: errors.map((e) => ({
      message: e.message,
      location: e.location,
    })),
    // Extract common error patterns
    isTimeout: /timeout|deadline|wait/i.test(errorText),
    isAssertionFail: /assertion|expected|\.toEqual|\.toContain/i.test(errorText),
    isConnectionError: /connection|network|ECONNREFUSED|ERR_/i.test(errorText),
    isDatabaseError: /database|postgres|constraint|foreign key/i.test(errorText),
    isFlakiness: /flaky|occasionally|inconsistent|race condition/i.test(errorText),
    isEnvError: test.isEnvError || /process\.env|undefined|ReferenceError/.test(errorText),
    isSetup: test.isSetup || false,
    keywords: extractKeywords(test.title + " " + errorText),
  };

  return diagnostics;
}

/**
 * Extract searchable keywords from text
 */
function extractKeywords(text) {
  const keywords = new Set();

  // Extract quoted strings and code snippets
  const quoted = text.match(/'[^']+'/g) || [];
  quoted.forEach((q) => keywords.add(q.slice(1, -1)));

  // Extract function names and paths
  const funcNames = text.match(/\b[a-z_][a-zA-Z0-9_]*\(/g) || [];
  funcNames.forEach((f) => keywords.add(f.slice(0, -1)));

  // Extract field/table names
  const fields = text.match(/\b[a-z_][a-z0-9_]*\b/gi) || [];
  fields.forEach((f) => {
    if (f.length > 3 && f.length < 30) keywords.add(f.toLowerCase());
  });

  return Array.from(keywords).slice(0, 10);
}

/**
 * Load existing failure knowledge base
 */
function loadKnowledgeBase() {
  if (!existsSync(KB_FILE)) {
    return { entries: [], compactedAt: null, totalRuns: 0 };
  }

  const content = readFileSync(KB_FILE, "utf8");
  const json = content.split("\n---\n").slice(1)?.[0];

  if (!json) return { entries: [], compactedAt: null, totalRuns: 0 };

  try {
    return JSON.parse(json);
  } catch {
    return { entries: [], compactedAt: null, totalRuns: 0 };
  }
}

/**
 * Find if a failure matches an existing pattern
 */
function findMatchingEntry(diagnostics, entries) {
  return entries.find((entry) => {
    // Match by test file and similar keywords
    if (entry.file !== diagnostics.file) return false;

    const common = diagnostics.keywords.filter((k) =>
      entry.keywords?.includes(k)
    ).length;

    // Match if at least 2 keywords overlap
    return common >= 2 || entry.test === diagnostics.test;
  });
}

/**
 * Update knowledge base with new failures
 */
function updateKnowledgeBase(failures, existingKb) {
  const now = new Date().toISOString();
  let updated = false;

  for (const diag of failures) {
    const existing = findMatchingEntry(diag, existingKb.entries);

    if (existing) {
      // Update existing entry
      existing.lastSeen = now;
      existing.occurrences = (existing.occurrences ?? 1) + 1;
      existing.errorMessages = Array.from(
        new Set([
          ...(existing.errorMessages ?? []),
          ...diag.errors.map((e) => e.message),
        ])
      ).slice(0, 5);
    } else {
      // New failure pattern
      existingKb.entries.push({
        test: diag.test,
        file: diag.file,
        project: diag.project,
        firstSeen: now,
        lastSeen: now,
        occurrences: 1,
        errorMessages: diag.errors.map((e) => e.message).slice(0, 3),
        keywords: diag.keywords,
        diagnosticFlags: {
          timeout: diag.isTimeout,
          assertion: diag.isAssertionFail,
          network: diag.isConnectionError,
          database: diag.isDatabaseError,
          flaky: diag.isFlakiness,
        },
        notes: extractDiagnosticNotes(diag),
        resolution: null,
      });
      updated = true;
    }
  }

  existingKb.totalRuns = (existingKb.totalRuns ?? 0) + 1;
  existingKb.lastUpdated = now;

  return { kb: existingKb, hasNew: updated };
}

/**
 * Extract diagnostic recommendations from errors
 */
function extractDiagnosticNotes(diag) {
  const notes = [];

  if (diag.isSetup) {
    notes.push("SETUP FAILURE - check server startup, database, or build. See e2e/.out/server.log, seed.log, or build.log");
  }
  if (diag.isEnvError) {
    notes.push("Environment variable missing - check that all required env vars are set before running tests");
  }
  if (diag.isTimeout) {
    notes.push("Timeout or waiting issue - check server responsiveness, page load times, or selector waits");
  }
  if (diag.isConnectionError) {
    notes.push("Connection error - verify app server is running, database is accessible");
  }
  if (diag.isDatabaseError) {
    notes.push("Database issue - check migrations ran, constraints, or data state");
  }
  if (diag.isFlakiness) {
    notes.push("Flaky test - may need retry logic, timing adjustments, or state cleanup");
  }
  if (diag.isAssertionFail) {
    notes.push("Assertion failed - verify expected values match actual state");
  }

  return notes;
}

/**
 * Check setup logs for pre-flight failures
 */
function checkSetupLogs() {
  const failures = [];

  // Check database migration
  const migrateLog = join(OUT, "migrate.log");
  if (existsSync(migrateLog)) {
    const content = readFileSync(migrateLog, "utf8");
    if (content.includes("error") || content.includes("Error") || content.includes("ECONNREFUSED")) {
      failures.push({
        projectName: "setup",
        file: "e2e/run.mjs",
        title: "database migration failed",
        status: "failed",
        errors: [
          {
            message: extractErrorLine(content),
            location: "e2e/.out/migrate.log",
          },
        ],
        durationMs: 0,
        isSetup: true,
      });
    }
  }

  // Check seed step
  const seedLog = join(OUT, "seed.log");
  if (existsSync(seedLog)) {
    const content = readFileSync(seedLog, "utf8");
    if (content.includes("error") || content.includes("Error") || content.includes("ECONNREFUSED")) {
      failures.push({
        projectName: "setup",
        file: "e2e/run.mjs",
        title: "demo seed failed",
        status: "failed",
        errors: [
          {
            message: extractErrorLine(content),
            location: "e2e/.out/seed.log",
          },
        ],
        durationMs: 0,
        isSetup: true,
      });
    }
  }

  // Check server startup
  const serverLog = join(OUT, "server.log");
  if (existsSync(serverLog)) {
    const content = readFileSync(serverLog, "utf8");
    // Look for crash indicators
    if (
      content.includes("ENOENT") ||
      content.includes("Cannot find") ||
      content.includes("process.env.") ||
      content.includes("undefined is not") ||
      content.includes("ReferenceError") ||
      content.includes("TypeError") ||
      /exit.*code|crashed|SIGKILL|SIGSEGV/.test(content)
    ) {
      failures.push({
        projectName: "setup",
        file: "e2e/run.mjs",
        title: "app server startup failed or crashed",
        status: "failed",
        errors: [
          {
            message: extractErrorLine(content),
            location: "e2e/.out/server.log",
          },
        ],
        durationMs: 0,
        isSetup: true,
        isEnvError: detectEnvError(content),
      });
    }
  }

  // Check build step
  const buildLog = join(OUT, "build.log");
  if (existsSync(buildLog)) {
    const content = readFileSync(buildLog, "utf8");
    if (
      content.includes("error") &&
      (content.includes("Error") || content.includes("failed") || content.includes("ERR!"))
    ) {
      failures.push({
        projectName: "setup",
        file: "e2e/run.mjs",
        title: "app build failed",
        status: "failed",
        errors: [
          {
            message: extractErrorLine(content),
            location: "e2e/.out/build.log",
          },
        ],
        durationMs: 0,
        isSetup: true,
      });
    }
  }

  return failures;
}

/**
 * Extract the most relevant error line from a log
 */
function extractErrorLine(content) {
  const lines = content.split("\n");
  // Find first line with error keyword
  const errorLine = lines.find(
    (l) =>
      /error|Error|failed|Failed|undefined|ReferenceError|TypeError/i.test(l)
  );
  if (errorLine) return errorLine.slice(0, 150);

  // Fall back to first substantial line
  const substantialLine = lines.find((l) => l.trim().length > 10);
  return substantialLine?.slice(0, 150) ?? "unknown error in setup logs";
}

/**
 * Detect if error is likely due to missing environment variables
 */
function detectEnvError(content) {
  return /process\.env\.|undefined is not|ReferenceError|Cannot read property/.test(
    content
  );
}

/**
 * Load test results from Playwright JSON
 */
function loadTestResults() {
  const results = [];

  for (const tag of ["main", "audit"]) {
    const file = join(OUT, `results-${tag}.json`);
    if (!existsSync(file)) continue;

    const json = JSON.parse(readFileSync(file, "utf8"));
    const walk = (suite) => {
      for (const spec of suite.specs ?? []) {
        for (const t of spec.tests ?? []) {
          results.push({
            projectName: t.projectName,
            file: spec.file,
            title: spec.title,
            status: t.status === "skipped" ? "skipped" : t.status === "flaky" ? "flaky" : t.status === "expected" ? "passed" : "failed",
            errors: (t.results?.at(-1)?.errors ?? []).map((e) => ({
              message: e.message,
              location: e.location,
            })),
            durationMs: t.results?.reduce((n, r) => n + (r.duration ?? 0), 0) ?? 0,
          });
        }
      }
      for (const child of suite.suites ?? []) walk(child);
    };

    for (const s of json.suites ?? []) walk(s);
  }

  return results;
}

/**
 * Generate markdown for the knowledge base
 */
function generateMarkdown(kb) {
  const lines = [
    "# E2E Test Failures & Diagnostics",
    "",
    "Auto-generated knowledge base of e2e test failures, patterns, and recovery steps.",
    "Updated after each test run via `e2e/lib/capture-failures.mjs`.",
    "",
    `**Last updated:** ${kb.lastUpdated || "never"}`,
    `**Total runs:** ${kb.totalRuns}`,
    `**Active patterns:** ${kb.entries.filter((e) => !e.resolution).length}`,
    `**Resolved:** ${kb.entries.filter((e) => e.resolution).length}`,
    "",
    "---",
    "",
    "## Quick Reference: Known Failure Patterns",
    "",
  ];

  // Group by project
  const byProject = {};
  for (const entry of kb.entries) {
    if (!byProject[entry.project]) byProject[entry.project] = [];
    byProject[entry.project].push(entry);
  }

  for (const [project, entries] of Object.entries(byProject)) {
    lines.push(`### ${project}`);
    lines.push("");

    for (const entry of entries.slice(0, 10)) {
      const status = entry.resolution ? "✅ RESOLVED" : "⚠️ OPEN";
      lines.push(`- **${entry.test}** (${status})`);
      lines.push(`  - Occurrences: ${entry.occurrences} | Last: ${entry.lastSeen.split("T")[0]}`);

      if (entry.diagnosticFlags) {
        const flags = Object.entries(entry.diagnosticFlags)
          .filter(([_, v]) => v)
          .map(([k]) => k)
          .join(", ");
        if (flags) lines.push(`  - Type: ${flags}`);
      }

      if (entry.errorMessages?.[0]) {
        lines.push(`  - Error: \`${entry.errorMessages[0].slice(0, 80)}\``);
      }

      if (entry.notes?.length) {
        lines.push(`  - 📝 ${entry.notes[0]}`);
      }

      if (entry.resolution) {
        lines.push(`  - ✅ Resolution: ${entry.resolution}`);
      }

      lines.push("");
    }
  }

  lines.push("---");
  lines.push("");
  lines.push("## Detailed Failure Log");
  lines.push("");

  for (const entry of kb.entries) {
    lines.push(`### ${entry.file} › ${entry.test}`);
    lines.push("");
    lines.push(`- **Project:** ${entry.project}`);
    lines.push(`- **First seen:** ${entry.firstSeen}`);
    lines.push(`- **Last seen:** ${entry.lastSeen}`);
    lines.push(`- **Occurrences:** ${entry.occurrences}`);
    lines.push("");

    if (entry.errorMessages?.length) {
      lines.push("**Error Messages:**");
      lines.push("");
      for (const msg of entry.errorMessages.slice(0, 3)) {
        lines.push(`\`\`\`${msg.length > 100 ? "text" : ""}`);
        lines.push(msg.slice(0, 300));
        lines.push("```");
        lines.push("");
      }
    }

    if (entry.diagnosticFlags) {
      lines.push("**Diagnostic Flags:**");
      for (const [flag, set] of Object.entries(entry.diagnosticFlags)) {
        if (set) lines.push(`- ${flag}: yes`);
      }
      lines.push("");
    }

    if (entry.notes?.length) {
      lines.push("**Diagnostic Notes:**");
      for (const note of entry.notes) {
        lines.push(`- ${note}`);
      }
      lines.push("");
    }

    if (entry.keywords?.length) {
      lines.push(`**Keywords:** ${entry.keywords.join(", ")}`);
      lines.push("");
    }

    if (entry.resolution) {
      lines.push(`**Resolution:** ${entry.resolution}`);
      lines.push("");
    } else {
      lines.push("**Status:** Open - needs investigation");
      lines.push("");
    }
  }

  return lines.join("\n");
}

/**
 * Main: capture failures and update knowledge base
 */
export function captureFailures() {
  console.log("[e2e] capturing test failures...");

  // Load results and existing knowledge
  const results = loadTestResults();
  const setupFailures = checkSetupLogs();

  const allResults = [...results, ...setupFailures];
  const failures = allResults
    .map((t) => parseFailure(t))
    .filter((f) => f !== null);

  if (failures.length === 0) {
    console.log("[e2e] no failures captured");
    return false;
  }

  console.log(`[e2e] found ${failures.length} failure(s)${setupFailures.length > 0 ? ` (${setupFailures.length} setup)` : ""}`);

  // Update knowledge base
  const existingKb = loadKnowledgeBase();
  const { kb, hasNew } = updateKnowledgeBase(failures, existingKb);

  // Write knowledge base
  const markdown = generateMarkdown(kb);
  const content = `${markdown}\n\n---\n${JSON.stringify(kb, null, 2)}\n`;
  writeFileSync(KB_FILE, content, "utf8");

  console.log(`[e2e] updated ${KB_FILE}`);

  if (hasNew) {
    console.log("[e2e] ⚠️  new failure patterns detected - review e2e-failures.md");
  }

  return hasNew;
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  captureFailures();
}
