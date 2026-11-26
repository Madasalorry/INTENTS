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
// The icon sets the live app knows: "none" plus the three makeSet() sets in icon-sets.ts.
const ICON_SET_IDS = ["none", "lucide", "emoji", "text"];
test("the known icon set ids match ICON_SETS in the playground icon registry", () => {
  const sets = read("src/lib/playground/icon-sets.ts");
  assert.match(sets, /\{ id: "none", name: "None \(live\)", render: \(\) => null \}/);
  for (const id of ["lucide", "emoji", "text"]) assert.match(sets, new RegExp(`makeSet\\("${id}"`));
});

test("the saved owner design reads as tokens, tier colours and the same module order as the live default", () => {
  const look = readPublished(design, MODULE_IDS, ICON_SET_IDS);
  assert.equal(look.tokens["--color-accent"], "#99a9f5");
  assert.deepEqual(look.tierColors, { low: "#94a3b8", medium: "#f59e0b", high: "#e11d48" });
  assert.deepEqual(
    look.modules.map((m) => m.id),
    DEFAULT_MODULES.map((m) => m.id),
  );
});

test("junk, unsafe values, unknown modules and bad colours are skipped, never thrown", () => {
  assert.equal(readPublished("not json", MODULE_IDS, ICON_SET_IDS), null);
  assert.equal(readPublished("[]", MODULE_IDS, ICON_SET_IDS), null);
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
    ICON_SET_IDS,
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
  // The shared applier ignores a late result after cleanup; the server copy is used when no local one is set.
  assert.match(hook, /function applyJson\(json: string\) \{\s*if \(!active\) return;/);
  assert.match(hook, /if \(published\) applyJson\(published\.designJson\)/);
});

test("the layout preset is read as classic, compact or spacious; anything else is null", () => {
  assert.equal(readPublished(design, MODULE_IDS, ICON_SET_IDS).preset, "classic");
  const withPreset = (preset) =>
    readPublished(JSON.stringify({ preset }), MODULE_IDS, ICON_SET_IDS).preset;
  assert.equal(withPreset("compact"), "compact");
  assert.equal(withPreset("spacious"), "spacious");
  assert.equal(withPreset("huge"), null);
  assert.equal(withPreset(5), null);
  assert.equal(readPublished(JSON.stringify({}), MODULE_IDS, ICON_SET_IDS).preset, null);
});

test("the hook sets --preset-gap and --preset-pad for compact or spacious, clears them on cleanup, and leaves classic alone", () => {
  const hook = read("src/lib/use-published-design.ts");
  assert.match(hook, /PRESETS\.find\(\(p\) => p\.id === look\.preset && p\.id !== "classic"\)/);
  assert.match(hook, /vars\["--preset-gap"\] = preset\.gap/);
  assert.match(hook, /vars\["--preset-pad"\] = preset\.pad/);
  assert.match(hook, /for \(const name of set\) root\.style\.removeProperty\(name\)/);
  assert.match(
    hook,
    /for \(const \[name, value\] of Object\.entries\(vars\)\) \{\s*root\.style\.setProperty\(name, value\);\s*if \(!set\.includes\(name\)\) set\.push\(name\);/,
  );
});

test("the live Discover and You stacks and the main page padding read the layout preset, with today's values as fallback", () => {
  const discover = read("src/routes/index.tsx");
  assert.match(
    discover,
    // "w-full" is the full-width Discover design (2026-11-26); the preset gap must still be read.
    /<div className="(?:w-full )?space-y-\[var\(--preset-gap,0\.75rem\)\]">\s*\{order\.map/,
  );
  const you = read("src/components/screens/you.tsx");
  assert.match(you, /space-y-\[var\(--preset-gap,1rem\)\] motion-fade-in/);
  const shell = read("src/components/screens/shell.tsx");
  assert.equal(
    (shell.match(/px-\[var\(--preset-pad,var\(--page-padding,1\.25rem\)\)\]/g) ?? []).length,
    4,
  );
});

test("the saved owner design reads its icons: the lucide set, eight slot choices, size 0.9 and stroke 3", () => {
  const look = readPublished(design, MODULE_IDS, ICON_SET_IDS);
  assert.equal(look.icons.setId, "lucide");
  assert.deepEqual(look.icons.overrides, {
    bullet: "chevron",
    interest: "circle-dot",
    "tab.discover": "search",
    "tab.you": "user-round",
    "tab.chat": "messages-square",
    intent: "tag",
    safety: "ban",
    like: "plus",
  });
  assert.equal(look.icons.size, 0.9);
  assert.equal(look.icons.strokeWidth, 3);
});

test("icons are null for an unknown set id, a size or stroke out of range, or none at all", () => {
  const withIcons = (icons) =>
    readPublished(JSON.stringify({ icons }), MODULE_IDS, ICON_SET_IDS).icons;
  const good = { setId: "lucide", overrides: {}, size: 1, strokeWidth: 2 };
  assert.deepEqual(withIcons(good), { setId: "lucide", overrides: {}, size: 1, strokeWidth: 2 });
  assert.equal(withIcons({ ...good, setId: "wingdings" }), null);
  assert.equal(withIcons({ ...good, size: 3 }), null);
  assert.equal(withIcons({ ...good, size: 0.4 }), null);
  assert.equal(withIcons({ ...good, size: "0.9" }), null);
  assert.equal(withIcons({ ...good, strokeWidth: 5 }), null);
  assert.equal(withIcons({ ...good, strokeWidth: 0.2 }), null);
  assert.equal(withIcons(undefined), null);
  assert.equal(withIcons("lucide"), null);
});

test("junk icon overrides are dropped: bad keys, long keys, non-string or unsafe values", () => {
  const overrides = readPublished(
    JSON.stringify({
      icons: {
        setId: "emoji",
        size: 1,
        strokeWidth: 2,
        overrides: {
          "bad key!": "heart",
          [`${"a".repeat(41)}`]: "heart",
          "tab.chat": "messages-square",
          intent: 5,
          like: "<script>",
          safety: null,
        },
      },
    }),
    MODULE_IDS,
    ICON_SET_IDS,
  ).icons.overrides;
  assert.deepEqual(overrides, { "tab.chat": "messages-square" });
});

test("the hook passes the known icon sets and returns icons beside the modules; the route uses them or LIVE_ICONS", () => {
  const hook = read("src/lib/use-published-design.ts");
  assert.match(hook, /const ICON_SET_IDS = ICON_SETS\.map\(\(set\) => set\.id\)/);
  assert.match(hook, /readPublished\(json, MODULE_IDS, ICON_SET_IDS\)/);
  assert.match(hook, /if \(look\.icons\) setIcons\(look\.icons\)/);
  assert.match(hook, /return \{ modules, icons, screens \};/);
  const routeFile = read("src/routes/index.tsx");
  assert.match(
    routeFile,
    /const \{ modules: designModules, icons: publishedIcons, screens \} = usePublishedDesign\(\)/,
  );
  assert.match(routeFile, /publishedIcons \? makeIconRenderer\(publishedIcons\) : renderLiveIcon/);
  assert.match(routeFile, /const renderLiveIcon = makeIconRenderer\(LIVE_ICONS\)/);
  assert.match(routeFile, /<IconProvider render=\{renderIcon\}>/);
  assert.match(routeFile, /\} catch \{\s*return null;\s*\}/);
});

test("the server copy is the only source on load; the playground's local key is a signal, never read as a design", () => {
  const hook = read("src/lib/use-published-design.ts");
  // No local read: an old copy cannot hide a publish or revert made on another device or browser.
  assert.doesNotMatch(hook, /localStorage|getItem\(/);
  // On load it asks the server.
  assert.match(hook, /function load\(\) \{\s*const mine = \+\+latest;\s*getPublishedDesign\(\)/);
  assert.match(hook, /\n {4}load\(\);\n/);
  // Only the newest answer is applied, so a slow earlier read cannot restore an older design.
  assert.match(hook, /if \(!active \|\| mine !== latest\) return;/);
  // The storage signal refetches through the same path.
  assert.match(hook, /function onStorage[\s\S]*?load\(\);/);
  // A change to the key makes it refetch; the stored value is not applied.
  assert.match(hook, /if \(e\.key !== "intents-playground-v1"\) return;/);
  assert.doesNotMatch(hook, /e\.newValue/);
  // The playground only writes a timestamp, not the design.
  const controls = read("src/components/playground/publish-controls.tsx");
  assert.match(controls, /localStorage\.setItem\("intents-playground-v1", String\(Date\.now\(\)\)\)/);
  assert.doesNotMatch(controls, /setItem\("intents-playground-v1", JSON/);
});
