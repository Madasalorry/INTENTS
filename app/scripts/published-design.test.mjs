// The live app applies a published playground design: pure reader plus wiring checks.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { readPublished } from "../src/lib/published-design.ts";
import { MODULE_IDS, DEFAULT_MODULES } from "../src/components/screens/modules.ts";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(APP, rel), "utf8");
const design = read("docs/playground/designs/midnight-2026-11-10.json");

test("the saved owner design reads as tokens, tier colours and the same module order as the live default", () => {
  const look = readPublished(design, MODULE_IDS);
  assert.equal(look.tokens["--color-accent"], "#99a9f5");
  assert.deepEqual(look.tierColors, { low: "#94a3b8", medium: "#f59e0b", high: "#e11d48" });
  assert.deepEqual(
    look.modules.map((m) => m.id),
    DEFAULT_MODULES.map((m) => m.id),
  );
});

test("junk, unsafe values, unknown modules and bad colours are skipped, never thrown", () => {
  assert.equal(readPublished("not json", MODULE_IDS), null);
  assert.equal(readPublished("[]", MODULE_IDS), null);
  const look = readPublished(
    JSON.stringify({
      theme: {
        tokens: { "--color-bg": "url(http://x)", "--ok": "#fff", "bad name": "1", "--n": 5 },
      },
      tierColors: { low: "red", medium: "#f59e0b", high: "#e11d48" },
      layout: {
        modules: [
          { id: "photo", visible: true },
          { id: "nope", visible: true },
          { id: "photo", visible: true },
          { id: "bio" },
        ],
      },
    }),
    MODULE_IDS,
  );
  assert.deepEqual(look.tokens, { "--ok": "#fff" });
  assert.equal(look.tierColors, null);
  assert.deepEqual(look.modules, [{ id: "photo", visible: true }]);
});

test("wiring: one context feeds every profile card; the route applies it; nothing published means built-in", () => {
  assert.match(
    read("src/components/screens/design-context.ts"),
    /createContext<ModuleConfig\[\]>\(DEFAULT_MODULES\)/,
  );
  const profile = read("src/components/screens/profile.tsx");
  assert.equal((profile.match(/useDesignModules\(\)/g) ?? []).length, 2);
  assert.doesNotMatch(profile, /\?\? DEFAULT_MODULES/);
  assert.match(read("src/routes/index.tsx"), /DesignContext\.Provider value=\{designModules\}/);
  const hook = read("src/lib/use-published-design.ts");
  assert.match(hook, /getPublishedDesign\(\)/);
  assert.match(hook, /removeProperty/);
  assert.match(hook, /if \(!active \|\| !published\) return/);
});
