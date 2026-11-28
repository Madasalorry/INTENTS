#!/usr/bin/env node
/**
 * Display known test failures and diagnostics before running e2e tests
 *
 * Called at the start of e2e test runs to alert developers to:
 *   - Previously seen failures they might hit
 *   - Diagnostic steps to try before filing a new issue
 *   - Known workarounds or fixes
 */

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { APP_ROOT } from "./config.mjs";

const KB_FILE = join(APP_ROOT, "docs", "e2e-failures.md");

/**
 * Load and display the knowledge base summary
 */
export function displayKnownIssues() {
  if (!existsSync(KB_FILE)) {
    return;
  }

  const content = readFileSync(KB_FILE, "utf8");
  const [markdown, json] = content.split("\n---\n");

  // Extract just the summary and status sections
  const lines = markdown.split("\n");
  const summaryEnd = lines.findIndex((l) => l.startsWith("## 🔝"));

  if (summaryEnd > 0) {
    const summary = lines.slice(0, summaryEnd).join("\n");
    console.log("\n[e2e] 📚 Known Test Failure Patterns:");
    console.log(summary.replace(/^/gm, "    "));

    // Also highlight setup failures separately
    try {
      const kb = JSON.parse(json || "{}");
      const setupFailures = kb.entries?.filter((e) => e.file?.includes("run.mjs") && !e.resolution) ?? [];

      if (setupFailures.length > 0) {
        console.log("\n[e2e] ⚠️  SETUP FAILURES (may block tests):");
        for (const failure of setupFailures.slice(0, 3)) {
          console.log(`    ${failure.test} - ${failure.notes?.[0] ?? failure.errorMessages?.[0]?.slice(0, 60)}`);
        }
      }
    } catch {
      // Ignore JSON parsing errors
    }

    console.log("");
  }
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  displayKnownIssues();
}
