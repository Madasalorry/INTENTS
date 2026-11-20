// The Discovery mockup lives only in the Design Playground. These checks keep it there: it says so,
// it defaults to Variation A, it uses Radix and motion, and nothing in the live app imports it.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "src");
const FILE = "components/playground/DiscoveryPlayground.tsx";
const source = readFileSync(join(SRC, FILE), "utf8");

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

test("the file says it is playground only, and opens on Variation A", () => {
  assert.match(source, /Design Playground only — Discovery mockup/);
  assert.match(source, /useState<Variation>\("A"\)/);
  assert.match(source, /export function VariationA/);
  assert.match(source, /export function VariationB/);
});

test("it uses motion for the transition and Radix for the controls", () => {
  assert.match(source, /from "motion\/react"/);
  assert.match(source, /AnimatePresence/);
  assert.match(source, /ToggleGroup/);
  assert.match(source, /Popover/);
  assert.match(source, /Tooltip/);
  assert.match(source, /useReducedMotion/);
});

test("it has no product logic or data fetching", () => {
  assert.doesNotMatch(source, /fetch\(|createServerFn|useQuery|@\/lib\/intents/);
});

test("only the playground imports it; the live app and screens do not", () => {
  const importers = walk(SRC)
    .filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith("DiscoveryPlayground.tsx"))
    .filter((f) => /DiscoveryPlayground/.test(readFileSync(f, "utf8")))
    .map((f) => relative(SRC, f));
  // The other redesigns reuse its pieces; every redesign screen is mounted from the preview.
  assert.deepEqual(importers, [
    "components/playground/ChatPlayground.tsx",
    "components/playground/ExpressPlayground.tsx",
    "components/playground/InboxPlayground.tsx",
    "components/playground/LandingPlayground.tsx",
    "components/playground/NoticePlayground.tsx",
    "components/playground/OnboardingPlayground.tsx",
    "components/playground/SignInPlayground.tsx",
    "components/playground/YouPlayground.tsx",
    "components/playground/panels/redesign-panel.tsx",
    "components/playground/preview/screens.tsx",
  ]);
});
