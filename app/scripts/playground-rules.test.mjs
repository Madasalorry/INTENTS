// UX rules for the design playground: every rule has a failing and a passing fixture, and every
// fix must clear the finding it belongs to. Pure code only, so node loads the .ts files directly.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { checkState } from "../src/lib/playground/rules.ts";

// The baseline is the original design (saved as JSON), not the code defaults, so these fixtures
// do not depend on which design is live.
const ORIGINAL = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../docs/playground/designs/original-warm-paper.json"), "utf8"),
);
const DEFAULT_TOKENS = ORIGINAL.theme.tokens;
const DEFAULT_MODULES = ORIGINAL.layout.modules;

function base() {
  return {
    version: 1,
    view: { screen: "discover", device: "iphone15pro" },
    theme: {
      tokens: { ...DEFAULT_TOKENS },
      background: { image: null, size: "cover", position: "center", opacity: 1 },
      paletteId: "warm-paper",
    },
    layout: { modules: DEFAULT_MODULES.map((m) => ({ ...m })) },
    type: { copy: {}, editing: false },
    icons: { setId: "none", overrides: {} },
    ux: { acknowledged: [] },
  };
}

const withTokens = (patch) => {
  const s = base();
  Object.assign(s.theme.tokens, patch);
  return s;
};
const withModules = (fn) => {
  const s = base();
  s.layout.modules = fn(s.layout.modules);
  return s;
};
const withCopy = (copy) => {
  const s = base();
  s.type.copy = copy;
  return s;
};
const ids = (s) => checkState(s).map((v) => v.id);
const find = (s, id) => checkState(s).find((v) => v.id === id);

/** Applies the fix for `id` and checks that the finding is gone. Returns the new state. */
function fixClears(s, id) {
  const found = find(s, id);
  assert.ok(found, `expected ${id} in ${ids(s).join(", ")}`);
  assert.ok(found.fix, `${id} should offer a fix`);
  const next = { ...s, ...found.fix.apply(s) };
  assert.ok(!ids(next).includes(id), `fix should clear ${id}; still have ${ids(next).join(", ")}`);
  return next;
}

test("the live defaults have no findings at all", () => {
  assert.deepEqual(checkState(base()), []);
});

test("findings are sorted locked, then warn, then info, with stable unique ids", () => {
  const s = withTokens({ "--color-ink": "#aaaaaa", "--font-size-base": "0.5rem" });
  s.layout.modules = s.layout.modules.map((m) => (m.id === "photo" ? { ...m, visible: false } : m));
  const found = checkState(s);
  const rank = { locked: 0, warn: 1, info: 2 };
  for (let i = 1; i < found.length; i += 1) {
    assert.ok(rank[found[i - 1].severity] <= rank[found[i].severity]);
  }
  assert.equal(new Set(found.map((v) => v.id)).size, found.length);
  assert.deepEqual(ids(s), ids(s));
});

// ----- Contrast ------------------------------------------------------------------------

test("contrast: low-contrast pairs fail and the fix clears them", () => {
  const cases = [
    ["contrast:ink-bg", { "--color-ink": "#b8ad9c" }],
    ["contrast:ink-surface", { "--color-ink": "#c9c3b8" }],
    ["contrast:muted-bg", { "--color-muted": "#a39a8c" }],
    ["contrast:muted-surface", { "--color-muted": "#bdb6aa" }],
    ["contrast:accent-ink-accent", { "--color-accent-ink": "#c98a6f" }],
    ["contrast:accent-bg", { "--color-accent": "#d8c9a8" }],
    ["contrast:accent-surface", { "--color-accent": "#efe6d2" }],
  ];
  for (const [id, patch] of cases) {
    const s = withTokens(patch);
    const next = fixClears(s, id);
    assert.ok(!ids(next).some((x) => x === id));
  }
});

test("contrast: the fix changes only the failing colour, by lightness", () => {
  const s = withTokens({ "--color-ink": "#b8ad9c" });
  const next = fixClears(s, "contrast:ink-bg");
  const changed = Object.keys(DEFAULT_TOKENS).filter(
    (k) => (next.theme?.tokens ?? s.theme.tokens)[k] !== s.theme.tokens[k],
  );
  assert.deepEqual(changed, ["--color-ink"]);
});

test("contrast: passing fixtures do not fail", () => {
  const s = withTokens({
    "--color-ink": "#000000",
    "--color-bg": "#ffffff",
    "--color-surface": "#ffffff",
  });
  assert.ok(!ids(s).some((id) => id.startsWith("contrast:")));
});

test("contrast: a pair just above the limit is info, not a warning", () => {
  // Muted text is about 4.59:1 on the warm background.
  const s = withTokens({ "--color-muted": "#726b62" });
  const near = find(s, "contrast-near:muted-bg");
  assert.ok(near, "expected an info finding");
  assert.equal(near.severity, "info");
  assert.equal(near.fix, undefined);
  assert.ok(!ids(s).includes("contrast:muted-bg"));
});

test("contrast: ignores values that are not hex colours", () => {
  const s = withTokens({ "--color-ink": "not-a-colour" });
  assert.ok(!ids(s).some((id) => id.startsWith("contrast:ink")));
});

// ----- Spacing scale -------------------------------------------------------------------

test("spacing: scale must grow strictly; the fix sorts and spaces it", () => {
  const s = withTokens({ "--space-xs": "1rem", "--space-sm": "0.5rem", "--space-md": "0.5rem" });
  const next = fixClears(s, "spacing:order");
  const t = next.theme.tokens;
  const v = ["--space-xs", "--space-sm", "--space-md", "--space-lg"].map((n) => parseFloat(t[n]));
  for (let i = 1; i < v.length; i += 1) assert.ok(v[i] > v[i - 1]);
});

test("spacing: values off the 4 px grid are flagged and snapped", () => {
  for (const name of ["--space-md", "--module-gap", "--module-padding", "--page-padding"]) {
    const s = withTokens({ [name]: name === "--space-md" ? "1.1rem" : "0.6875rem" });
    const next = fixClears(s, `spacing:grid:${name}`);
    const n = parseFloat(next.theme.tokens[name]);
    assert.equal(Math.abs(n / 0.25 - Math.round(n / 0.25)) < 1e-6, true);
  }
});

test("spacing: px values count (12px is on the grid, 13px is not)", () => {
  assert.ok(!ids(withTokens({ "--module-gap": "12px" })).includes("spacing:grid:--module-gap"));
  assert.ok(ids(withTokens({ "--module-gap": "13px" })).includes("spacing:grid:--module-gap"));
});

test("spacing: radii must grow strictly", () => {
  const s = withTokens({ "--radius-sm": "1.5rem", "--radius-md": "1rem", "--radius-lg": "1rem" });
  const next = fixClears(s, "radius:order");
  const t = next.theme.tokens;
  assert.ok(parseFloat(t["--radius-sm"]) < parseFloat(t["--radius-md"]));
  assert.ok(parseFloat(t["--radius-md"]) < parseFloat(t["--radius-lg"]));
  assert.ok(!ids(base()).includes("radius:order"));
});

// ----- Uniform module padding ----------------------------------------------------------

test("modules: space above must be a multiple of the gap or 0.25rem", () => {
  const set = (value) =>
    withModules((m) => m.map((x) => (x.id === "bio" ? { ...x, spaceBefore: value } : x)));
  assert.ok(ids(set(0.4)).includes("module:space:bio"));
  assert.ok(!ids(set(0.5)).includes("module:space:bio"));
  assert.ok(!ids(set(1.5)).includes("module:space:bio")); // 2 x the 0.75 gap
  assert.ok(!ids(set(0)).includes("module:space:bio"));
  const next = fixClears(set(0.4), "module:space:bio");
  assert.ok(!ids(next).includes("module:space:bio"));
});

test("modules: a gap that is off the 4 px grid still allows its own multiples", () => {
  const s = withTokens({ "--module-gap": "0.625rem" });
  s.layout.modules = s.layout.modules.map((x) =>
    x.id === "bio" ? { ...x, spaceBefore: 1.25 } : x,
  );
  assert.ok(!ids(s).includes("module:space:bio"));
});

test("modules: mixed alignment across visible modules is flagged", () => {
  const mixed = withModules((m) =>
    m.map((x) =>
      x.id === "bio" ? { ...x, align: "center" } : x.id === "intent" ? { ...x, align: "start" } : x,
    ),
  );
  fixClears(mixed, "module:align");
  const same = withModules((m) =>
    m.map((x) => (x.id === "bio" || x.id === "intent" ? { ...x, align: "center" } : x)),
  );
  assert.ok(!ids(same).includes("module:align"));
  const hidden = withModules((m) =>
    m.map((x) =>
      x.id === "bio"
        ? { ...x, align: "center" }
        : x.id === "intent"
          ? { ...x, align: "start", visible: false }
          : x,
    ),
  );
  assert.ok(!ids(hidden).includes("module:align"));
});

test("modules: scale outside 0.75x to 1.5x is flagged and clamped", () => {
  const set = (scale) => withModules((m) => m.map((x) => (x.id === "bio" ? { ...x, scale } : x)));
  assert.ok(ids(set(0.5)).includes("module:scale:bio"));
  assert.ok(ids(set(2)).includes("module:scale:bio"));
  assert.ok(!ids(set(0.75)).includes("module:scale:bio"));
  assert.ok(!ids(set(1.5)).includes("module:scale:bio"));
  fixClears(set(2), "module:scale:bio");
});

// ----- Type hierarchy and readability --------------------------------------------------

test("type: display must be at least 1.25x base", () => {
  const s = withTokens({ "--font-size-base": "1.25rem", "--font-size-display": "1.5rem" });
  const next = fixClears(s, "type:display-ratio");
  assert.ok(parseFloat(next.theme.tokens["--font-size-display"]) >= 1.25 * 1.25);
  assert.ok(
    !ids(withTokens({ "--font-size-base": "1rem", "--font-size-display": "1.25rem" })).includes(
      "type:display-ratio",
    ),
  );
});

test("type: base above 1.25rem breaks the hierarchy; below 0.875rem is a readability warning", () => {
  const big = withTokens({ "--font-size-base": "1.5rem", "--font-size-display": "3rem" });
  fixClears(big, "type:base-range");
  const small = withTokens({ "--font-size-base": "0.8125rem", "--font-size-display": "2rem" });
  assert.ok(ids(small).includes("read:base-size"));
  assert.ok(!ids(small).includes("type:base-range"));
  fixClears(small, "read:base-size");
  const ok = withTokens({ "--font-size-base": "0.875rem" });
  assert.ok(!ids(ok).includes("read:base-size"));
});

test("type: line height must be 1.3 to 1.8", () => {
  fixClears(withTokens({ "--line-height": "1.1" }), "type:line-height");
  fixClears(withTokens({ "--line-height": "2" }), "type:line-height");
  assert.ok(!ids(withTokens({ "--line-height": "1.3" })).includes("type:line-height"));
  assert.ok(!ids(withTokens({ "--line-height": "1.8" })).includes("type:line-height"));
});

test("type: font stacks must not be empty", () => {
  const s = withTokens({ "--font-sans": "  ", "--font-display": "" });
  fixClears(s, "type:font-stack:--font-sans");
  fixClears(s, "type:font-stack:--font-display");
  assert.ok(!ids(base()).some((id) => id.startsWith("type:font-stack")));
});

test("readability: badge padding below 0.125rem warns", () => {
  const s = withTokens({ "--badge-padding-y": "0.0625rem" });
  fixClears(s, "read:badge-padding:--badge-padding-y");
  assert.ok(
    !ids(withTokens({ "--badge-padding-y": "0.125rem" })).some((id) => id.startsWith("read:badge")),
  );
});

// ----- Colour harmony ------------------------------------------------------------------

test("harmony: accent too close to the background in hue and lightness warns", () => {
  const s = withTokens({ "--color-bg": "#f4efe6", "--color-accent": "#ecdcc0" });
  fixClears(s, "harmony:accent-bg");
  // Same lightness, far apart in hue: fine.
  assert.ok(
    !ids(withTokens({ "--color-bg": "#f4efe6", "--color-accent": "#c5d9ee" })).includes(
      "harmony:accent-bg",
    ),
  );
  // Very different lightness, same hue: fine.
  assert.ok(!ids(base()).includes("harmony:accent-bg"));
});

test("harmony: a very wide saturation spread across ink, muted and accent warns", () => {
  const s = withTokens({
    "--color-ink": "#1a1a1a",
    "--color-muted": "#666666",
    "--color-accent": "#ff2a00",
  });
  const next = fixClears(s, "harmony:saturation");
  assert.ok(!ids(next).includes("harmony:saturation"));
  assert.ok(!ids(base()).includes("harmony:saturation"));
});

// ----- Locked rules --------------------------------------------------------------------

test("A6: medal, star or flame icons on interest or intent are locked", () => {
  for (const id of [
    "star",
    "lucide:flame",
    "crown",
    "trophy",
    "medal-2",
    "award",
    "gauge",
    "bar-chart-2",
    "meter",
    "fire",
    "🔥",
    "★",
  ]) {
    for (const slot of ["interest", "intent"]) {
      const s = base();
      s.icons.overrides = { [slot]: id };
      const found = find(s, `A6:icon:${slot}`);
      assert.ok(found, `${id} on ${slot}`);
      assert.equal(found.severity, "locked");
      fixClears(s, `A6:icon:${slot}`);
    }
  }
});

test("A6: harmless icons, and forbidden ones on other slots, pass", () => {
  const ok = base();
  ok.icons.overrides = {
    interest: "heart",
    intent: "start-circle",
    location: "map-pin",
    back: "arrow-left",
  };
  assert.ok(!ids(ok).some((id) => id.startsWith("A6:")));
  const elsewhere = base();
  elsewhere.icons.overrides = { location: "star" };
  assert.ok(!ids(elsewhere).some((id) => id.startsWith("A6:")));
});

test("A6: icon sets whose id matches the list are locked", () => {
  const s = base();
  s.icons.setId = "star-pack";
  const next = fixClears(s, "A6:set");
  assert.equal(next.icons.setId, "none");
  for (const setId of ["none", "lucide", "emoji", "text"]) {
    const ok = base();
    ok.icons.setId = setId;
    assert.ok(!ids(ok).includes("A6:set"));
  }
});

test("A7: interest badge above photo, name or bio is locked", () => {
  const moved = withModules((m) => {
    const badge = m.find((x) => x.id === "interestBadge");
    return [badge, ...m.filter((x) => x.id !== "interestBadge")];
  });
  const found = find(moved, "A7:order");
  assert.equal(found.severity, "locked");
  const next = fixClears(moved, "A7:order");
  const order = next.layout.modules.map((m) => m.id);
  assert.ok(order.indexOf("interestBadge") > order.indexOf("bio"));
  assert.ok(order.indexOf("interestBadge") > order.indexOf("photo"));

  // Bio after the badge only.
  const bioLate = withModules((m) => {
    const rest = m.filter((x) => x.id !== "bio");
    const at = rest.findIndex((x) => x.id === "interestBadge");
    return [...rest.slice(0, at + 1), m.find((x) => x.id === "bio"), ...rest.slice(at + 1)];
  });
  assert.ok(ids(bioLate).includes("A7:order"));
  assert.ok(!ids(base()).includes("A7:order"));
});

test("A7: a hidden badge may sit anywhere; flowing name below the badge is flagged", () => {
  const hiddenFirst = withModules((m) => {
    const badge = { ...m.find((x) => x.id === "interestBadge"), visible: false };
    return [badge, ...m.filter((x) => x.id !== "interestBadge")];
  });
  assert.ok(!ids(hiddenFirst).some((id) => id.startsWith("A7:")));
  const flow = withModules((m) => {
    const rest = m.filter((x) => x.id !== "interestBadge" && x.id !== "nameAge");
    const badge = m.find((x) => x.id === "interestBadge");
    const name = { ...m.find((x) => x.id === "nameAge"), placement: "flow" };
    return [rest[0], badge, name, ...rest.slice(1)];
  });
  assert.ok(ids(flow).includes("A7:order"));
});

test("A7: photo hidden while the badge is shown is locked", () => {
  const s = withModules((m) => m.map((x) => (x.id === "photo" ? { ...x, visible: false } : x)));
  assert.equal(find(s, "A7:photo-hidden").severity, "locked");
  const next = fixClears(s, "A7:photo-hidden");
  assert.equal(next.layout.modules.find((m) => m.id === "photo").visible, true);
  const both = withModules((m) =>
    m.map((x) => (x.id === "photo" || x.id === "interestBadge" ? { ...x, visible: false } : x)),
  );
  assert.ok(!ids(both).includes("A7:photo-hidden"));
});

test("A1 and A8: digits or percent in recipient-facing copy are locked", () => {
  for (const text of ["Interested 3", "Strong interest, 95%", "5 people like you"]) {
    const s = withCopy({ inboxEmpty: text });
    assert.equal(find(s, "A1:digits:inboxEmpty").severity, "locked", text);
    const next = fixClears(s, "A1:digits:inboxEmpty");
    assert.equal(next.type.copy.inboxEmpty, undefined);
  }
  assert.ok(!ids(withCopy({ inboxEmpty: "Nothing yet" })).some((id) => id.startsWith("A1:")));
  // Numbers on the sender's side are fine.
  assert.ok(
    !ids(withCopy({ onboardingBody: "You get 12 tokens each day." })).some((id) =>
      id.startsWith("A1:"),
    ),
  );
  // Placeholders are not numbers.
  assert.ok(!ids(withCopy({ discoverEmpty: "{n} left" })).some((id) => id.startsWith("A1:")));
  fixClears(withCopy({ youBadgeLine: "You spent a token" }), "A1:token:youBadgeLine");
});

test("locked badge words: overrides that differ are locked", () => {
  for (const [key, text] of [
    ["levelStandard", "Into you"],
    ["levelHigh", "Very interested"],
    ["levelStrong", "Strong interest!"],
  ]) {
    const s = withCopy({ [key]: text });
    assert.equal(find(s, `A6:badge-word:${key}`).severity, "locked");
    fixClears(s, `A6:badge-word:${key}`);
  }
  const same = withCopy({
    levelStandard: "Interested",
    levelHigh: "Highly interested",
    levelStrong: "Strong interest",
  });
  assert.deepEqual(ids(same), []);
});

test("banned words from docs/12 in any copy override are locked", () => {
  const banned = [
    "Boost your profile",
    "Gold member",
    "Top picks",
    "Last chance",
    "Don't miss out",
    "Don’t miss out",
    "They used their last tokens",
    "You owe a reply",
    "Premium visibility",
    "Maximum interest",
    "Rose",
    "Bid now",
    "Spent 3 of 10",
    "Waiting for your reply",
    "Super like",
  ];
  for (const text of banned) {
    const s = withCopy({ landingTitle: text });
    assert.ok(ids(s).includes("copy:banned:landingTitle"), text);
    fixClears(s, "copy:banned:landingTitle");
  }
  for (const text of [
    "A quieter kind of interest.",
    "Stop",
    "Roses are fine in a garden? no: rosewood",
    "Bidirectional",
  ]) {
    assert.ok(!ids(withCopy({ landingTitle: text })).includes("copy:banned:landingTitle"), text);
  }
});

test("countdown, timer, seen and read wording is locked", () => {
  for (const text of [
    "Countdown to expiry",
    "A timer is running",
    "Seen just now",
    "Read 2m ago",
    "6 hours left",
    "Expires in a day",
    "Hurry",
  ]) {
    const s = withCopy({ interestSent: text });
    assert.ok(ids(s).includes("A4:time:interestSent"), text);
    fixClears(s, "A4:time:interestSent");
  }
  for (const text of ["Interest sent", "Already sent", "Thread"]) {
    assert.ok(!ids(withCopy({ interestSent: text })).includes("A4:time:interestSent"), text);
  }
});

test("locked findings cite a docs/15 rule or the copy rules, and never block (no throw, fix optional)", () => {
  const s = withCopy({ levelStandard: "Gold 5%" });
  s.icons.overrides = { interest: "star" };
  const locked = checkState(s).filter((v) => v.severity === "locked");
  assert.ok(locked.length >= 4);
  for (const v of locked) {
    assert.match(v.rule, /A\d|badge|Banned|Locked/i);
    assert.ok(v.message.length > 10);
  }
});
