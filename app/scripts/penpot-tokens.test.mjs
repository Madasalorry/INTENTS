// The Penpot token file and the import script's colour copy must match the live colours in
// src/styles.css. Nothing else checks them, so a changed live colour would go stale silently.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(APP, rel), "utf8");

const tokens = JSON.parse(read("docs/design/penpot/penpot-tokens.json")).global.color;
const styles = read("src/styles.css");
const importer = read("scripts/penpot-import.mjs");
const NAMES = ["bg", "surface", "ink", "muted", "accent", "accent-ink", "line", "dismissed"];

test("the Penpot base colours equal the live colours in styles.css", () => {
  for (const name of NAMES) {
    const live = styles.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1];
    assert.ok(live, `--color-${name} exists in styles.css`);
    assert.equal(tokens[name].$value.toLowerCase(), live.toLowerCase(), `color/${name}`);
  }
});

test("the import script's colour copy equals the Penpot token file", () => {
  for (const name of NAMES) {
    const copy = importer.match(new RegExp(`"color/${name}":\\s*"(#[0-9a-fA-F]{6})"`))?.[1];
    assert.ok(copy, `color/${name} is listed in penpot-import.mjs`);
    assert.equal(copy.toLowerCase(), tokens[name].$value.toLowerCase(), `color/${name}`);
  }
});

test("the Penpot files live under app/ and are not wired into the product", () => {
  const pkg = read("package.json");
  assert.doesNotMatch(pkg, /penpot/i);
  assert.match(read("scripts/penpot-to-design.mjs"), /docs\/design\/penpot\/penpot-tokens\.json/);
});
