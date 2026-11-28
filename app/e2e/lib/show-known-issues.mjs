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
  const markdown = content.split("\n---\n")[0];

  // Extract just the summary and status sections
  const lines = markdown.split("\n");
  const summaryEnd = lines.findIndex((l) => l.startsWith("## 🔝"));

  if (summaryEnd > 0) {
    const summary = lines.slice(0, summaryEnd).join("\n");
    console.log("\n[e2e] 📚 Known Test Failure Patterns:");
    console.log(summary.replace(/^/gm, "    "));
    console.log("");
  }
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  displayKnownIssues();
}
