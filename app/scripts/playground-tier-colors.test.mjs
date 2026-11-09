// Design Playground only: the tier colour helper and the popover wiring. Pure code and file
// reads, so node loads the .ts helper directly.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { tierColorVars } from "../src/lib/playground/tier-colors.ts";

const TIERS = { low: "#94a3b8", medium: "#f59e0b", high: "#e11d48" };
const popover = readFileSync(
  new URL("../src/components/playground/panels/tier-colors.tsx", import.meta.url),
  "utf8",
);

test("tierColorVars maps each tier to its CSS variable", () => {
  assert.deepEqual(tierColorVars(TIERS), {
    "--tier-low": "#94a3b8",
    "--tier-medium": "#f59e0b",
    "--tier-high": "#e11d48",
  });
});

test("tierColorVars follows the values it is given, with no other keys", () => {
  const style = tierColorVars({ low: "#000000", medium: "#ffffff", high: "#123456" });
  assert.deepEqual(Object.keys(style).sort(), ["--tier-high", "--tier-low", "--tier-medium"]);
  assert.equal(style["--tier-high"], "#123456");
});

test("the popover file is Design Playground only and uses Radix Popover", () => {
  assert.match(popover.split("\n")[0], /Design Playground only/);
  assert.match(popover, /import \{ Popover \} from "radix-ui"/);
  assert.match(popover, /<Popover\.Root>/);
  assert.match(popover, /<Popover\.Content/);
});

test("the popover is bound to the store actions", () => {
  assert.match(popover, /usePlayground\(\(s\) => s\.tierColors\)/);
  assert.match(popover, /usePlayground\(\(s\) => s\.setTierColor\)/);
  assert.match(popover, /usePlayground\(\(s\) => s\.resetTierColors\)/);
  assert.match(popover, /type="color"/);
  assert.match(popover, /Reset colours/);
});
