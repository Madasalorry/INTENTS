// The Landing redesign lives only in the Design Playground, in the Discovery style. These checks keep it
// there, keep its wording editable through the app's copy keys, and keep the ring free of numbers.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const source = readFileSync(join(SRC, "components/playground/LandingPlayground.tsx"), "utf8");
const copy = readFileSync(join(SRC, "lib/copy.ts"), "utf8");
const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

test("the file says it is playground only, and opens on Variation A", () => {
  assert.match(source, /Design Playground only — Landing page, Discovery style/);
  assert.match(source, /useState<Variation>\("A"\)/);
});

test("all the wording goes through T with the live Landing's copy keys, so the Copy panel edits it", () => {
  for (const key of ["appName", "landingTitle", "landingBody", "landingStart", "landingChecking"]) {
    assert.match(source, new RegExp(`<T k="${key}" />`), key);
    assert.match(copy, new RegExp(`\\b${key}:`), `${key} exists in copy.ts`);
  }
});

test("the ring is decorative: no numbers or labels; no countdown or waiting wording", () => {
  assert.doesNotMatch(code, /COMPATIBILITY|Compatibility|\.value\}%|countdown|timer|waiting|last chance/i);
});

test("the session-check state is a Radix Switch, and motion animates the swap with reduced motion honoured", () => {
  assert.match(source, /Switch\.Root/);
  assert.match(source, /from "motion\/react"/);
  assert.match(source, /AnimatePresence/);
  assert.match(source, /useReducedMotion/);
});

test("it reuses the Discovery pieces and has no product logic, sign-in or fetching", () => {
  assert.match(source, /from "\.\/DiscoveryPlayground"/);
  assert.match(source, /VariationMenu/);
  assert.doesNotMatch(code, /fetch\(|createServerFn|useQuery|@\/lib\/intents|@\/lib\/auth|navigate\(/);
});

test("only the playground preview imports it", () => {
  const importers = walk(SRC)
    .filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith("LandingPlayground.tsx"))
    .filter((f) => /LandingPlayground/.test(readFileSync(f, "utf8")))
    .map((f) => relative(SRC, f));
  assert.deepEqual(importers, ["components/playground/preview/screens.tsx"]);
});
