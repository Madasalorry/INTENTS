// The Chat-page redesign lives only in the Design Playground, in the Discovery style. These checks keep
// it there, keep it editable, and keep it inside the match and no-bid rules.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const source = readFileSync(join(SRC, "components/playground/ChatPlayground.tsx"), "utf8");
const copy = readFileSync(join(SRC, "lib/copy.ts"), "utf8");

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

test("the file says it is playground only, and opens on Variation A", () => {
  assert.match(source, /Design Playground only — Chat page, Discovery style/);
  assert.match(source, /useState<Variation>\("A"\)/);
});

test("the app's own wording goes through T / useT, so the Copy panel edits it", () => {
  for (const key of ["matchTitle", "matchSub", "youBadgeLine", "sayHello", "messagePlaceholder", "blockConfirmTitle", "unmatchConfirmTitle"]) {
    assert.match(source, new RegExp(`"${key}"`), key);
    assert.match(copy, new RegExp(`\\b${key}:`), `${key} exists in copy.ts`);
  }
  // Block, Unmatch and Report are rendered from a list of keys, each through <T k={key} />.
  for (const key of ["block", "unmatch", "report"]) assert.match(source, new RegExp(`\\["${key}", on`), key);
  assert.match(source, /<T k=\{key\} \/>/);
});

test("the card hides the other person's level and shows only your own as Low, Medium or High (settled 2026-11-09)", () => {
  assert.doesNotMatch(source, /s\.theirs|\btheirs\b|Their badge/, "no received level anywhere");
  assert.match(source, /levelStandard:\s*"Low",\s*levelHigh:\s*"Medium",\s*levelStrong:\s*"High"/);
  assert.match(source, /TIER\[s\.mine\]/);
  assert.match(source, /words=\{TIER\}/, "the sample editor offers the tiers");
  assert.match(source, /Settled by owner decision 2026-11-09/, "the decision is written in the file");
  assert.match(source, /docs\/12, 13 and 15/, "the header names the docs that settle it");
});

test("no costs, balances, read receipts or numbers; Block and Unmatch ask first", () => {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.doesNotMatch(code, /balance|token|\bseen\b|\bread\b|Delivered|cost/i);
  assert.match(source, /ConfirmDialog/);
});

test("it uses motion and Radix, reuses the Discovery pieces, and has no product logic or fetching", () => {
  assert.match(source, /from "motion\/react"/);
  assert.match(source, /AnimatePresence/);
  assert.match(source, /ToggleGroup/);
  assert.match(source, /useReducedMotion/);
  assert.match(source, /from "\.\/DiscoveryPlayground"/);
  assert.doesNotMatch(source, /fetch\(|createServerFn|useQuery|@\/lib\/intents/);
});

test("only the playground preview imports it", () => {
  const importers = walk(SRC)
    .filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith("ChatPlayground.tsx"))
    .filter((f) => /ChatPlayground/.test(readFileSync(f, "utf8")))
    .map((f) => relative(SRC, f));
  // The Inbox playground reuses its badge picker and tab bar.
  assert.deepEqual(importers, ["components/playground/InboxPlayground.tsx", "components/playground/preview/screens.tsx"]);
});
