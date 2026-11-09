// The Inbox redesign lives only in the Design Playground, in the Discovery style. These checks keep it
// there, keep it editable, and keep it inside the no-bid rules for the recipient's side (docs/15).
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const source = readFileSync(join(SRC, "components/playground/InboxPlayground.tsx"), "utf8");
const copy = readFileSync(join(SRC, "lib/copy.ts"), "utf8");
const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

test("the file says it is playground only, and opens on Variation A", () => {
  assert.match(source, /Design Playground only — Inbox page, Discovery style/);
  assert.match(source, /useState<Variation>\("A"\)/);
});

test("the app's own wording goes through T / useT with real copy keys, so the Copy panel edits it", () => {
  for (const key of ["inboxEmpty", "openProfile", "expressInterestBack", "notForMe", "block", "blockConfirmTitle"]) {
    assert.match(source, new RegExp(`"${key}"`), key);
    assert.match(copy, new RegExp(`\\b${key}:`), `${key} exists in copy.ts`);
  }
  assert.match(source, /<T k="inboxEmpty"/);
  assert.match(source, /<T k="notForMe"/);
});

test("the recipient's side: badge words only, no costs, counts, markers, timers or receipts", () => {
  assert.doesNotMatch(code, /\bcost\b|token|\bseen\b|\bread\b|countdown|expires|new interest|unread|\bnew\b/i);
  assert.doesNotMatch(code, /people\.length\}|\.length\} (interest|people)/i, "no count of people who sent interest");
  assert.match(code, /t\(p\.badge\)/);
});

test("the ring is the same for every badge (tint only), and the cost only appears in the live reply sheet", () => {
  assert.match(code, /const TINT/);
  assert.match(source, /ExpressInterest/);
  assert.match(source, /MOCK_BALANCE/);
  assert.doesNotMatch(code, /drop-shadow|shadow-\[0_0/, "no glow that could be bigger for Strong interest");
});

test("not for me is quiet (struck-through list, no notice) and Block asks first", () => {
  assert.match(source, /DismissedList/);
  assert.match(source, /ConfirmDialog/);
});

test("it uses motion and Radix, reuses the Discovery and Chat pieces, and has no product logic or fetching", () => {
  assert.match(source, /from "motion\/react"/);
  assert.match(source, /AnimatePresence/);
  assert.match(source, /useReducedMotion/);
  assert.match(source, /from "\.\/DiscoveryPlayground"/);
  assert.match(source, /from "\.\/ChatPlayground"/);
  assert.doesNotMatch(code, /fetch\(|createServerFn|useQuery|@\/lib\/intents/);
});

test("only the playground preview imports it", () => {
  const importers = walk(SRC)
    .filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith("InboxPlayground.tsx"))
    .filter((f) => /InboxPlayground/.test(readFileSync(f, "utf8")))
    .map((f) => relative(SRC, f));
  assert.deepEqual(importers, ["components/playground/preview/screens.tsx"]);
});
