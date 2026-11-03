// The Radix kit's dim behind sheets and dialogs is a playground token (--overlay-dim). These checks
// keep the token, the CSS utility and the two overlays in step. Pure file reads.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
