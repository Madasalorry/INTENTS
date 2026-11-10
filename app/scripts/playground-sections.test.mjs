// Drag-and-drop sections on the six redesign screens: the saved shape, the store actions, the shared
// SectionStack, and that every screen uses it for both variations. File reads only.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const read = (rel) => readFileSync(join(SRC, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

test("the saved state has section orders per screen, and an older save without them still loads", () => {
  const types = read("lib/playground/types.ts");
  assert.match(types, /screens: z\.record\(z\.string\(\), z\.array\(z\.string\(\)\)\)\.default\(\{\}\)/);
  assert.match(types, /screens: \{\}/, "the default state has none");
});

test("the store has set and reset actions, and the module actions keep the saved section orders", () => {
  const store = read("lib/playground/store.ts");
  assert.match(store, /setSectionOrder: \(key: string, ids: string\[\]\) => void/);
  assert.match(store, /resetSectionOrder: \(key\?: string\) => void/);
  for (const action of ["setModules", "moveModule", "updateModule", "resetModules"]) {
    const start = store.indexOf(`${action}:`, store.indexOf("create<PlaygroundStore>"));
    assert.ok(start > 0, action);
    assert.match(store.slice(start, start + 400), /\.\.\.s\.layout/, `${action} keeps layout.screens`);
  }
});

test("SectionStack: layout-neutral when design mode is off; a handle, drag and arrow keys when on; announced", () => {
  const src = read("components/playground/sections.tsx") + read("components/playground/DraggableModule.tsx");
  assert.match(src, /className="contents"/);
  assert.match(src, /Reorder\.Group/);
  assert.match(src, /Reorder\.Item/);
  assert.match(src, /dragListener=\{false\}/);
  assert.match(src, /ArrowUp/);
  assert.match(src, /ArrowDown/);
  assert.match(src, /role="status"/);
  assert.match(src, /min-h-11 min-w-11/, "44 px handle");
  assert.match(src, /Switch\.Root/);
  assert.match(src, /useReducedMotion/);
});

const SCREENS = [
  ["LandingPlayground", "landing"],
  ["OnboardingPlayground", "onboarding"],
  ["DiscoveryPlayground", "discovery"],
  ["InboxPlayground", "inbox"],
  ["ChatPlayground", "chat"],
  ["YouPlayground", "you"],
  ["SignInPlayground", "signin"],
  ["NoticePlayground", "notice"],
  ["ExpressPlayground", "express"],
];

for (const [file, screen] of SCREENS) {
  test(`${screen}: sections are draggable in both variations, with the design controls in its settings`, () => {
    const src = strip(read(`components/playground/${file}.tsx`));
    assert.match(src, /from "\.\/sections"/);
    assert.match(src, /SectionStack/);
    assert.match(src, /DesignControls/);
    // Variation A and B each have their own saved order (the key uses the screen and the variation).
    if (screen === "inbox" || screen === "chat" || screen === "you" || screen === "express") {
      assert.match(src, new RegExp(`sectionKey\\("${screen}", variation\\)`), "keyed by the current variation");
    } else {
      assert.match(src, new RegExp(`sectionKey\\("${screen}", "A"\\)`), "variation A key");
      assert.match(src, new RegExp(`sectionKey\\("${screen}", "B"\\)`), "variation B key");
    }
  });
}

test("the spring comes from the shared ring-geometry module, with no import cycle and no second copy", () => {
  assert.match(read("components/playground/ring-geometry.ts"), /export const spring/);
  assert.match(read("components/playground/sections.tsx"), /from "\.\/ring-geometry"/);
  assert.throws(() => read("components/playground/motion-presets.ts"), "the duplicate preset file is gone");
});

test("nothing outside the playground imports the sections code", () => {
  for (const f of ["routes/index.tsx", "components/screens/profile.tsx", "components/screens/shell.tsx"]) {
    assert.doesNotMatch(read(f), /playground\/sections|SectionStack/, f);
  }
});
