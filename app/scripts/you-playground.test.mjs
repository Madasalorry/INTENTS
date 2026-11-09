// The You-page redesign lives only in the Design Playground, in the Discovery style. These checks
// keep it there, keep it free of compatibility numbers, and keep it reusing the Discovery pieces.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const source = readFileSync(join(SRC, "components/playground/YouPlayground.tsx"), "utf8");

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

test("the file says it is playground only, and opens on Variation A", () => {
  assert.match(source, /Design Playground only — You page, Discovery style/);
  assert.match(source, /useState<Variation>\("A"\)/);
});

test("it reuses the Discovery pieces instead of copying them", () => {
  for (const name of ["BottomBar", "CARD_CLASS", "LevelControl", "TopBar", "arc", "spring"]) {
    assert.match(source, new RegExp(`\\b${name}\\b`), name);
  }
  assert.match(source, /from "\.\/DiscoveryPlayground"/);
});

test("it uses motion for the transitions and Radix ToggleGroup for the controls", () => {
  assert.match(source, /from "motion\/react"/);
  assert.match(source, /AnimatePresence/);
  assert.match(source, /ToggleGroup/);
  assert.match(source, /useReducedMotion/);
});

test("the ring is decorative: no compatibility numbers (docs/15 A8), no product logic, no fetching", () => {
  assert.doesNotMatch(source, /\.value\}%|COMPATIBILITY|Compatibility/);
  assert.doesNotMatch(source, /fetch\(|createServerFn|useQuery|@\/lib\/intents/);
});

test("only the playground preview imports it", () => {
  const importers = walk(SRC)
    .filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith("YouPlayground.tsx"))
    .filter((f) => /YouPlayground/.test(readFileSync(f, "utf8")))
    .map((f) => relative(SRC, f));
  assert.deepEqual(importers, ["components/playground/preview/screens.tsx"]);
});
