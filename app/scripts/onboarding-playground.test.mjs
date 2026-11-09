// The Onboarding redesign lives only in the Design Playground, in the Discovery style. These checks keep it
// there, keep its wording editable through the live copy keys, and keep the app's own intent and gender options.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const source = readFileSync(join(SRC, "components/playground/OnboardingPlayground.tsx"), "utf8");
const copy = readFileSync(join(SRC, "lib/copy.ts"), "utf8");
const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

test("the file says it is playground only, and opens on Variation A", () => {
  assert.match(source, /Design Playground only — Onboarding page, Discovery style/);
  assert.match(source, /useState<Variation>\("A"\)/);
});

test("the wording goes through T / useT with the live Onboarding's copy keys, so the Copy panel edits it", () => {
  for (const key of ["onboardingTitle", "onboardingBody", "onboardingError", "onboardingSubmit", "fieldName", "fieldAge", "fieldCity", "fieldGender", "fieldIntent", "back", "discoverNext"]) {
    assert.match(source, new RegExp(`"${key}"`), key);
    assert.match(copy, new RegExp(`\\b${key}:`), `${key} exists in copy.ts`);
  }
});

test("it offers the app's own intents and genders (read-only constants), nothing invented", () => {
  assert.match(source, /from "@\/lib\/intents-profile"/);
  assert.match(source, /INTENTS\.map/);
  assert.match(source, /INTENT_LABELS\[/);
  assert.match(source, /GENDERS\.map/);
  assert.match(source, /GENDER_LABEL/);
});

test("the ring is decorative: no numbers or labels, no pressure wording", () => {
  assert.doesNotMatch(code, /COMPATIBILITY|Compatibility|\.value\}%|countdown|timer|last chance|hurry/i);
});

test("it uses Radix (ToggleGroup, Switch) and motion with reduced motion honoured, and reuses the Discovery pieces", () => {
  assert.match(source, /ToggleGroup/);
  assert.match(source, /Switch\.Root/);
  assert.match(source, /from "motion\/react"/);
  assert.match(source, /AnimatePresence/);
  assert.match(source, /useReducedMotion/);
  assert.match(source, /from "\.\/DiscoveryPlayground"/);
  assert.match(source, /VariationMenu/);
});

test("no sign-in, saving or fetching; the only product import is the read-only profile constants", () => {
  assert.doesNotMatch(code, /fetch\(|createServerFn|useQuery|@\/lib\/auth|navigate\(/);
  const imports = [...code.matchAll(/from "(@\/lib\/[^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(imports.sort(), [
    "@/lib/intents-profile",
    "@/lib/playground/mock-data",
    "@/lib/playground/section-order",
  ]);
});

test("only the playground preview imports it", () => {
  const importers = walk(SRC)
    .filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith("OnboardingPlayground.tsx"))
    .filter((f) => /OnboardingPlayground/.test(readFileSync(f, "utf8")))
    .map((f) => relative(SRC, f));
  assert.deepEqual(importers, ["components/playground/preview/screens.tsx"]);
});
