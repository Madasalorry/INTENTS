// Live Landing redesign (owner 2026-11-10): a centred layout with a purely decorative ring above the same
// wording; no labels, data, numbers or motion on the ring.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "src/components/screens/shell.tsx"), "utf8");
const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const ring = code.slice(code.indexOf("function LandingRing"), code.indexOf("export function LandingView"));
const view = code.slice(code.indexOf("export function LandingView"), code.indexOf("export type OnboardingForm"));

test("the ring is decorative: hidden from screen readers, no text, no data, no motion", () => {
  assert.match(ring, /aria-hidden/);
  assert.doesNotMatch(ring, /<text|textPath|props|parts|motion|%/);
  assert.doesNotMatch(code, /from "motion\/react"/);
});

test("the Landing keeps its wording keys and Start control, centred, with the ring first", () => {
  for (const k of ["appName", "landingTitle", "landingBody", "landingStart", "landingChecking"]) assert.match(view, new RegExp(`"${k}"`), k);
  assert.match(view, /text-center/);
  assert.ok(view.indexOf("<LandingRing />") < view.indexOf('"landingTitle"'));
});
