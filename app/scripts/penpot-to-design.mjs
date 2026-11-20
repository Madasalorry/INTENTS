/**
 * penpot-to-design.mjs
 * Reads a W3C token JSON file (exported from Penpot Tokens plugin) and
 * transforms it into the designJson format that publishDesign() accepts.
 *
 * Usage:
 *   node scripts/penpot-to-design.mjs [input.json] [output.json]
 *
 * Defaults:
 *   input  → docs/design/penpot/penpot-tokens.json (next to the app, not the working directory)
 *   output → stdout (pipe into your publish call)
 *
 * Full pipeline (run from app/):
 *   node scripts/penpot-to-design.mjs docs/design/penpot/penpot-tokens.json > /tmp/design.json
 *   # Then POST /tmp/design.json to your publishDesign endpoint, or paste
 *   # it into the playground's Import panel.
 */

import { readFileSync, writeFileSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";

const [,, inputArg, outputArg] = process.argv;
const DEFAULT_INPUT = resolve(dirname(fileURLToPath(import.meta.url)), "../docs/design/penpot/penpot-tokens.json");
const inputPath  = inputArg ? resolve(inputArg) : DEFAULT_INPUT;
const outputPath = outputArg ? resolve(outputArg) : null;

// ── Read W3C token file ────────────────────────────────────────────────────

let raw;
try {
  raw = JSON.parse(readFileSync(inputPath, "utf8"));
} catch (e) {
  console.error("Cannot read input:", e.message);
  process.exit(1);
}

// ── Flatten nested W3C groups into dotted paths ────────────────────────────

function flatten(obj, prefix = "") {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k.startsWith("$")) continue;
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && "$value" in v) {
      out[path] = { value: v["$value"], type: v["$type"], description: v["$description"] };
    } else if (v && typeof v === "object") {
      Object.assign(out, flatten(v, path));
    }
  }
  return out;
}

const tokens = flatten(raw);

// ── Map to designJson ──────────────────────────────────────────────────────
//
// designJson shape (see src/lib/playground-types.ts):
// {
//   colors: {
//     bg, surface, ink, muted, accent, accentInk, line, dismissed,
//     ringDistance, ringAge, ringIntent, ringActive,
//     ringDistanceLight, ringAgeLight, ringIntentLight, ringActiveLight,
//     tierLow, tierMedium, tierHigh,
//   },
//   spacing: { gapCompact, gapDefault, gapRelaxed, padDefault },
//   typography: { display, body },
// }
//
// Key mapping: W3C dotted path → designJson key

const COLOR_MAP = {
  "global.color.bg":            "bg",
  "global.color.surface":       "surface",
  "global.color.ink":           "ink",
  "global.color.muted":         "muted",
  "global.color.accent":        "accent",
  "global.color.accent-ink":    "accentInk",
  "global.color.line":          "line",
  "global.color.dismissed":     "dismissed",
  "global.ring.distance":       "ringDistance",
  "global.ring.distance-light": "ringDistanceLight",
  "global.ring.age":            "ringAge",
  "global.ring.age-light":      "ringAgeLight",
  "global.ring.intent":         "ringIntent",
  "global.ring.intent-light":   "ringIntentLight",
  "global.ring.active":         "ringActive",
  "global.ring.active-light":   "ringActiveLight",
  "global.tier.low":            "tierLow",
  "global.tier.medium":         "tierMedium",
  "global.tier.high":           "tierHigh",
};

const SPACING_MAP = {
  "global.spacing.gap-compact": "gapCompact",
  "global.spacing.gap-default": "gapDefault",
  "global.spacing.gap-relaxed": "gapRelaxed",
  "global.spacing.pad-default": "padDefault",
};

const TYPO_MAP = {
  "global.typography.display": "display",
  "global.typography.body":    "body",
};

// ── Build output ───────────────────────────────────────────────────────────

const colors   = {};
const spacing  = {};
const typography = {};
const missing  = [];

for (const [path, key] of Object.entries(COLOR_MAP)) {
  if (tokens[path]) {
    colors[key] = tokens[path].value;
  } else {
    missing.push(path);
  }
}

for (const [path, key] of Object.entries(SPACING_MAP)) {
  if (tokens[path]) {
    spacing[key] = tokens[path].value;
  } else {
    missing.push(path);
  }
}

for (const [path, key] of Object.entries(TYPO_MAP)) {
  if (tokens[path]) {
    typography[key] = tokens[path].value;
  } else {
    missing.push(path);
  }
}

if (missing.length) {
  process.stderr.write(`Warning: ${missing.length} token(s) not found in input:\n`);
  missing.forEach(p => process.stderr.write(`  ${p}\n`));
}

const designJson = {
  _source: "penpot-to-design.mjs",
  _generated: new Date().toISOString(),
  colors,
  spacing,
  typography,
};

const output = JSON.stringify(designJson, null, 2);

if (outputPath) {
  writeFileSync(outputPath, output, "utf8");
  console.error(`✓ Written to ${outputPath}`);
} else {
  process.stdout.write(output + "\n");
}
