// Design Playground only: layout presets. File reads only.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const read = (r) => readFileSync(join(SRC, r), "utf8");
test("presets cover every preset id and the frame sets their variables", () => {
  const presets = read("lib/playground/presets.ts");
  for (const id of ["classic", "compact", "spacious"])
    assert.match(presets, new RegExp(`id: "${id}"`));
  assert.match(
    read("components/playground/preview/device-frame.tsx"),
    /presetVars\(state\.preset\)/,
  );
});
test("the switcher is a Radix ToggleGroup with a motion layout highlight and keeps one preset on", () => {
  const src = read("components/playground/panels/preset-switcher.tsx");
  assert.match(src, /ToggleGroup\.Root/);
  assert.match(src, /layoutId/);
  assert.match(src, /useReducedMotion/);
  assert.match(src, /setPreset/);
  assert.match(src, /^\/\/ Design Playground only/);
});

test("the Discovery screen reads the tier colours and the layout preset gap", () => {
  const src = read("components/playground/DiscoveryPlayground.tsx");
  assert.match(src, /--tier-low/);
  assert.match(src, /--preset-gap/);
});

test("the You screen reads the layout preset gap and padding", () => {
  const src = read("components/playground/YouPlayground.tsx");
  assert.match(src, /--preset-gap/);
  assert.match(src, /--preset-pad/);
});
