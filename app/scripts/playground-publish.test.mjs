// Publishing a playground design to the live demo (owner only): validation, storage, and the owner lock.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { insertPublished, loadPublished } from "../src/lib/playground-publish.ts";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(APP, rel), "utf8");
const design = JSON.parse(read("docs/playground/designs/midnight-2026-11-10.json"));

async function db() {
  const pg = new PGlite();
  await pg.exec(read("migrations/0023_published_design.sql"));
  return (text, params) => pg.query(text, params).then((r) => r.rows);
}

test("nothing published reads as null; publish then revert; the newest row wins and history is kept", async () => {
  const q = await db();
  assert.equal(await loadPublished(q), null);
  const v1 = await insertPublished(q, design, "owner-1");
  const got = await loadPublished(q);
  assert.equal(got.version, v1);
  assert.equal(got.design.preset, "classic");
  const v2 = await insertPublished(q, null, "owner-1");
  assert.ok(v2 > v1);
  assert.equal((await loadPublished(q)).design, null);
  assert.equal((await q("select count(*)::int as n from published_design"))[0].n, 2);
});

test("the server validates with the Import rules and caps the size before storing", () => {
  const fns = read("src/lib/playground-publish.functions.ts");
  assert.match(fns, /parseImport/);
  assert.match(fns, /MAX_DESIGN_CHARS/);
  assert.match(fns, /await checkDesign\(data\.design\)/);
});

test("publish and revert are owner-only; the playground page checks the owner; the client sends no user id", () => {
  const fns = read("src/lib/playground-publish.functions.ts");
  const publish = fns.slice(fns.indexOf("export const publishDesign"));
  assert.match(fns, /requireOwner/);
  assert.match(fns, /assertSameSiteRequest/);
  assert.match(publish, /await owner\(\)/);
  assert.doesNotMatch(fns, /userId|user_id/);
  assert.match(read("src/routes/playground.tsx"), /playgroundAccess/);
  const ui = read("src/components/playground/publish-controls.tsx");
  assert.match(ui, /Publish to demo/);
  assert.match(ui, /target="_blank"/);
  assert.match(ui, /noopener/);
});
