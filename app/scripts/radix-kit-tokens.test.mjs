// The Radix kit's dim behind sheets and dialogs is a playground token (--overlay-dim). These checks
// keep the token, the CSS utility and the two overlays in step. Pure file reads.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { DEFAULT_TOKENS, TOKEN_BY_NAME } from "../src/lib/playground/tokens.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");

test("--overlay-dim is a 0.4 to 1 number whose default (0.8) is today's dim", () => {
  const def = TOKEN_BY_NAME["--overlay-dim"];
  assert.ok(def, "token exists");
  assert.equal(def.kind, "number");
  assert.equal(DEFAULT_TOKENS["--overlay-dim"], "0.8");
  assert.ok(def.min === 0.4 && def.max === 1);
  assert.ok(Number(def.default) >= def.min && Number(def.default) <= def.max);
});

test("the overlay-dim utility reads the token with the live default as its fallback", () => {
  const css = read("src/styles.css");
  const block = css.slice(css.indexOf("@utility overlay-dim"));
  assert.match(block, /color-mix\(in oklab, var\(--color-bg\) calc\(var\(--overlay-dim, 0\.8\) \* 100%\), transparent\)/);
});

test("the sheet and the confirm dialog both use it, and no kit overlay hardcodes the dim", () => {
  for (const file of ["sheet", "confirm-dialog"]) {
    const src = read(`src/components/ui/${file}.tsx`);
    assert.match(src, /overlay-dim/, `${file} uses overlay-dim`);
    assert.doesNotMatch(src, /bg-bg\/\d+/, `${file} has no fixed dim`);
  }
});

test("motion: the speed and easing tokens default to Tailwind's own, so the live look is unchanged", () => {
  const speed = TOKEN_BY_NAME["--motion-duration"];
  assert.equal(speed.kind, "number");
  assert.equal(DEFAULT_TOKENS["--motion-duration"], "0.15");
  assert.ok(speed.min === 0 && speed.max === 0.6 && speed.step === 0.05);
  assert.equal(TOKEN_BY_NAME["--motion-ease"].kind, "ease");
  assert.equal(DEFAULT_TOKENS["--motion-ease"], "cubic-bezier(0.4, 0, 0.2, 1)");
});

test("motion: the utilities read the tokens, and the switch uses them and still honours reduced motion", () => {
  const css = read("src/styles.css");
  for (const name of ["motion-colors", "motion-transform"]) {
    const block = css.slice(css.indexOf(`@utility ${name}`));
    assert.match(block, /transition-duration: calc\(var\(--motion-duration, 0\.15\) \* 1s\)/, name);
    assert.match(block, /transition-timing-function: var\(--motion-ease, cubic-bezier\(0\.4, 0, 0\.2, 1\)\)/, name);
  }
  const src = read("src/components/ui/switch.tsx");
  assert.match(src, /motion-colors/);
  assert.match(src, /motion-transform/);
  assert.doesNotMatch(src, /transition-(colors|transform)/, "no fixed-speed transitions left");
  assert.match(src, /motion-reduce:transition-none/, "reduced motion still turns it off");
});

test("open and close motion: both overlays and panels use it, it follows the motion tokens, and reduced motion turns it off", () => {
  const css = read("src/styles.css");
  for (const name of ["kit-fade", "kit-rise"]) {
    const block = css.slice(css.indexOf(`@utility ${name}`), css.indexOf("@utility", css.indexOf(`@utility ${name}`) + 10));
    assert.match(block, /animation-duration: calc\(var\(--motion-duration, 0\.15\) \* 2 \* 1s\)/, name);
    assert.match(block, /animation-timing-function: var\(--motion-ease/, name);
    assert.match(block, /data-state="open"/, name);
    assert.match(block, /data-state="closed"/, name);
    assert.match(block, /prefers-reduced-motion: reduce[\s\S]*animation: none/, `${name} honours reduced motion`);
  }
  assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g, ""), /bounce|overshoot|elastic/i, "calm: no bounce");
  for (const file of ["sheet", "confirm-dialog"]) {
    const src = read(`src/components/ui/${file}.tsx`);
    assert.match(src, /overlay-dim kit-fade/, `${file} overlay`);
    assert.match(src, /kit-rise/, `${file} panel`);
  }
});

test("You screen: press and fade use the shared utilities (the Motion tokens), with no fixed speeds, and reduced motion turns them off", () => {
  const css = read("src/styles.css");
  for (const name of ["motion-press", "motion-fade-in"]) {
    const start = css.indexOf(`@utility ${name}`);
    assert.ok(start >= 0, name);
    const block = css.slice(start, css.indexOf("\n}\n", start));
    assert.match(block, /var\(--motion-duration, 0\.15\)/, `${name} follows --motion-duration`);
    assert.match(block, /var\(--motion-ease, cubic-bezier\(0\.4, 0, 0\.2, 1\)\)/, `${name} follows --motion-ease`);
    assert.match(block, /prefers-reduced-motion: reduce/, `${name} honours reduced motion`);
  }
  const you = read("src/components/screens/you.tsx");
  assert.match(you, /motion-press/);
  assert.match(you, /motion-fade-in/);
  assert.doesNotMatch(you, /duration-\d+|ease-(in|out|linear)|starting:/, "no fixed speeds or easings in the screen");
});

test("docs/16 says the motion package is installed and points to the shared Motion settings", () => {
  const doc = read("docs/16_MOTION_RULES.md");
  assert.match(doc, /package \*\*is installed\*\*/);
  assert.match(doc, /--motion-duration/);
  assert.match(doc, /--motion-ease/);
  assert.doesNotMatch(doc, /package isn't installed/);
});

test("kit Tabs: the tab pills use the shared press (motion-press), so they follow the Motion settings", () => {
  const src = read("src/components/ui/tabs.tsx");
  assert.match(src, /data-\[state=active\]:text-bg motion-press/);
  assert.doesNotMatch(src, /duration-\d+|ease-(in|out)|transition-/, "no fixed speeds");
});

test("docs/16 says its rules win over the third-party Motion tool files", () => {
  const doc = read("docs/16_MOTION_RULES.md");
  assert.match(doc, /This doc wins over the tool files/);
  assert.match(doc, /Never run `npx` for a package the skill names/);
  assert.match(doc, /No proactive audits/);
  assert.doesNotMatch(doc, /not part of this change/);
});

test("Motion tools, when present: only the free MCP server is configured, and the skill and agent exist together", () => {
  const root = join(ROOT, "..");
  const mcpPath = join(root, ".mcp.json");
  if (existsSync(mcpPath)) {
    const mcp = JSON.parse(readFileSync(mcpPath, "utf8"));
    assert.deepEqual(Object.keys(mcp.mcpServers), ["motion"], "no motion-plus server");
    assert.equal(mcp.mcpServers.motion.url, "https://mcp.motion.dev");
  }
  assert.equal(existsSync(join(root, ".claude/skills/motion/SKILL.md")), existsSync(mcpPath), "skill and MCP config come together");
  assert.equal(existsSync(join(root, ".claude/agents/motion-reviewer.md")), existsSync(mcpPath), "agent and MCP config come together");
});
