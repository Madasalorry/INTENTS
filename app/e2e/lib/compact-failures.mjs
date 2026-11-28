#!/usr/bin/env node
/**
 * Compacts the e2e-failures knowledge base by:
 *   1. Deduplicating similar failure patterns
 *   2. Removing stale entries (not seen in X days)
 *   3. Promoting resolved entries to history
 *   4. Keeping the file lean and actionable
 *
 * Called after `captureFailures()` to maintain the knowledge base.
 * Stale threshold: entries not seen in 14 days are marked for archival.
 */

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { APP_ROOT } from "./config.mjs";

const KB_FILE = join(APP_ROOT, "docs", "e2e-failures.md");
const STALE_DAYS = 14;

/**
 * Load knowledge base JSON
 */
function loadKnowledgeBase() {
  if (!existsSync(KB_FILE)) return null;

  const content = readFileSync(KB_FILE, "utf8");
  const json = content.split("\n---\n").slice(1)?.[0];

  if (!json) return null;

  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/**
 * Calculate similarity between two entries
 */
function calculateSimilarity(a, b) {
  if (a.file !== b.file) return 0;
  if (a.project !== b.project) return 0;

  let score = 0;

  // Exact test match
  if (a.test === b.test) score += 100;

  // Similar keywords
  const keywordOverlap = a.keywords?.filter((k) =>
    b.keywords?.includes(k)
  ).length ?? 0;
  score += keywordOverlap * 10;

  // Similar error patterns
  const msgOverlap =
    a.errorMessages?.some((msg) =>
      b.errorMessages?.some((bmsg) => bmsg.includes(msg.slice(0, 30)))
    ) ?? false;
  if (msgOverlap) score += 20;

  // Same diagnostic flags
  const flagsSet = a.diagnosticFlags && b.diagnosticFlags;
  if (flagsSet) {
    for (const [flag, val] of Object.entries(a.diagnosticFlags)) {
      if (val === b.diagnosticFlags[flag]) score += 5;
    }
  }

  return score;
}

/**
 * Deduplicate and merge similar entries
 */
function deduplicateEntries(entries) {
  const merged = [];
  const processed = new Set();

  for (let i = 0; i < entries.length; i++) {
    if (processed.has(i)) continue;

    const entry = entries[i];
    let combined = { ...entry };

    // Find similar entries
    for (let j = i + 1; j < entries.length; j++) {
      if (processed.has(j)) continue;

      const similarity = calculateSimilarity(entry, entries[j]);
      if (similarity >= 30) {
        // Merge entries
        const other = entries[j];
        combined.occurrences += other.occurrences ?? 1;
        combined.lastSeen = new Date(
          Math.max(
            new Date(combined.lastSeen).getTime(),
            new Date(other.lastSeen).getTime()
          )
        ).toISOString();

        combined.errorMessages = Array.from(
          new Set([...(combined.errorMessages ?? []), ...(other.errorMessages ?? [])])
        ).slice(0, 5);

        combined.notes = Array.from(
          new Set([...(combined.notes ?? []), ...(other.notes ?? [])])
        );

        processed.add(j);
      }
    }

    merged.push(combined);
    processed.add(i);
  }

  return merged;
}

/**
 * Remove stale entries (not seen recently)
 */
function pruneStaleEntries(entries) {
  const now = new Date();
  const staleThreshold = new Date(now.getTime() - STALE_DAYS * 24 * 60 * 60 * 1000);

  const active = [];
  const archived = [];

  for (const entry of entries) {
    const lastSeen = new Date(entry.lastSeen);

    if (lastSeen < staleThreshold && !entry.resolution) {
      archived.push({ ...entry, archivedAt: now.toISOString() });
    } else {
      active.push(entry);
    }
  }

  return { active, archived };
}

/**
 * Sort entries by recency and severity
 */
function prioritizeEntries(entries) {
  return entries.sort((a, b) => {
    // Resolved entries last
    if (a.resolution && !b.resolution) return 1;
    if (!a.resolution && b.resolution) return -1;

    // Higher occurrence first
    if (b.occurrences !== a.occurrences) {
      return (b.occurrences ?? 1) - (a.occurrences ?? 1);
    }

    // More recent first
    return new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime();
  });
}

/**
 * Generate compact markdown
 */
function generateCompactMarkdown(kb, archived) {
  const lines = [
    "# E2E Test Failures & Diagnostics",
    "",
    "Auto-generated knowledge base of e2e test failures, patterns, and recovery steps.",
    "Updated and compacted after each test run.",
    "",
    `**Last compacted:** ${new Date().toISOString().split("T")[0]}`,
    `**Total runs:** ${kb.totalRuns}`,
    `**Active patterns:** ${kb.entries.length}`,
    `**Archived (${STALE_DAYS}+ days inactive):** ${archived.length}`,
    "",
    "## 🚦 Status Summary",
    "",
  ];

  // Status dashboard
  const byStatus = {
    open: kb.entries.filter((e) => !e.resolution).length,
    resolved: kb.entries.filter((e) => e.resolution).length,
  };

  const byType = {};
  for (const entry of kb.entries) {
    for (const [flag, set] of Object.entries(entry.diagnosticFlags ?? {})) {
      if (set) {
        byType[flag] = (byType[flag] ?? 0) + 1;
      }
    }
  }

  lines.push(`- 🔴 Open: ${byStatus.open}`);
  lines.push(`- ✅ Resolved: ${byStatus.resolved}`);
  lines.push("");

  // Highlight setup failures
  const setupFailures = kb.entries.filter((e) => e.file?.includes("run.mjs"));
  if (setupFailures.length > 0) {
    lines.push("### ⚠️ Setup Failures (Pre-Flight)");
    for (const entry of setupFailures) {
      lines.push(`- **${entry.test}** (${entry.occurrences}x)`);
      if (entry.errorMessages?.[0]) {
        lines.push(`  - \`${entry.errorMessages[0].slice(0, 80)}\``);
      }
      if (entry.notes?.length) {
        lines.push(`  - 📝 ${entry.notes[0]}`);
      }
    }
    lines.push("");
  }

  if (Object.keys(byType).length > 0) {
    lines.push("**By failure type:**");
    for (const [type, count] of Object.entries(byType)) {
      lines.push(`- ${type}: ${count}`);
    }
    lines.push("");
  }

  // Top failures
  if (kb.entries.length > 0) {
    lines.push("## 🔝 Most Frequent Failures");
    lines.push("");

    const top = kb.entries
      .filter((e) => !e.resolution)
      .sort((a, b) => (b.occurrences ?? 1) - (a.occurrences ?? 1))
      .slice(0, 5);

    for (const entry of top) {
      lines.push(`### ${entry.test}`);
      lines.push(`- **File:** \`${entry.file}\``);
      lines.push(`- **Occurrences:** ${entry.occurrences}`);
      lines.push(`- **Last seen:** ${entry.lastSeen.split("T")[0]}`);

      if (entry.errorMessages?.[0]) {
        lines.push(`- **Error:** \`${entry.errorMessages[0].slice(0, 100)}\``);
      }

      if (entry.notes?.length) {
        lines.push(`- **Guidance:** ${entry.notes[0]}`);
      }

      lines.push("");
    }
  }

  // All active entries (compact)
  if (kb.entries.length > 0) {
    lines.push("## 📋 All Active Patterns");
    lines.push("");

    const byProject = {};
    for (const entry of kb.entries) {
      if (!byProject[entry.project]) byProject[entry.project] = [];
      byProject[entry.project].push(entry);
    }

    for (const [project, entries] of Object.entries(byProject)) {
      lines.push(`### ${project}`);
      for (const entry of entries) {
        const status = entry.resolution ? "✅" : "⚠️";
        lines.push(
          `- ${status} **${entry.test}** (${entry.occurrences}x, ${entry.lastSeen.split("T")[0]})`
        );
      }
      lines.push("");
    }
  }

  // Footer with instructions
  lines.push("---");
  lines.push("");
  lines.push("## How to use this knowledge base");
  lines.push("");
  lines.push("1. **Before running e2e tests:** Read the top failures above to understand known issues");
  lines.push("2. **After failures:** Check if your failure matches a known pattern here");
  lines.push("3. **To resolve:** Add a `resolution` field to an entry in the JSON data below");
  lines.push("4. **Stale entries:** Removed after 14 days of inactivity automatically");
  lines.push("");

  return lines.join("\n");
}

/**
 * Main: compact the knowledge base
 */
export function compactFailures() {
  console.log("[e2e] compacting failure knowledge base...");

  const kb = loadKnowledgeBase();
  if (!kb) {
    console.log("[e2e] no knowledge base to compact");
    return;
  }

  // Deduplicate
  const deduped = deduplicateEntries(kb.entries ?? []);
  console.log(`[e2e] deduplicated to ${deduped.length} from ${(kb.entries ?? []).length}`);

  // Prune stale
  const { active, archived } = pruneStaleEntries(deduped);
  if (archived.length > 0) {
    console.log(`[e2e] archived ${archived.length} stale entries`);
  }

  // Prioritize
  const prioritized = prioritizeEntries(active);

  // Generate markdown
  const markdown = generateCompactMarkdown({ ...kb, entries: prioritized }, archived);

  // Prepare updated KB
  const updatedKb = {
    ...kb,
    entries: prioritized,
    archivedCount: (kb.archivedCount ?? 0) + archived.length,
    compactedAt: new Date().toISOString(),
  };

  // Write
  const content = `${markdown}\n\n---\n${JSON.stringify(updatedKb, null, 2)}\n`;
  writeFileSync(KB_FILE, content, "utf8");

  console.log(`[e2e] compacted knowledge base: ${KB_FILE}`);
  console.log(
    `[e2e] active patterns: ${active.length}, archived: ${archived.length}`
  );
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  compactFailures();
}
