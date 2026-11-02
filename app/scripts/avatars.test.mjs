// Demo profile pictures (scripts/generate-avatars.mjs, docs/demo/AVATARS.md).
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { renderAvatar } from "./generate-avatars.mjs";
import { buildDemoRows, photoFor } from "./seed-demo-lib.mjs";
import { cleanPhotos } from "../src/lib/intents-profile.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(readFileSync(join(ROOT, "seed", "demo.config.json"), "utf8"));
const listed = JSON.parse(readFileSync(join(ROOT, "src", "lib", "demo-avatars.json"), "utf8"));
const WOMEN_ONLY = ["long, straight", "long, wavy", "long, side parted", "bun", "curly, full", "pixie cut", "bob"];
const style = (t) => t.hair.split(", ").slice(1).join(", ");

test("every demo profile has its own picture, and the app accepts it", () => {
  const rows = buildDemoRows(config);
  assert.equal(new Set(rows.map((r) => r.photos[0])).size, rows.length, "no two profiles share a picture");
  for (const row of rows) {
    const n = Number(row.user_id.replace("demo-", ""));
    assert.deepEqual(row.photos, [`/uploads/demo-${n}.svg`]);
    assert.equal(cleanPhotos(row.photos).ok, true, `${row.user_id} passes the app's photo check`);
    const size = statSync(join(ROOT, "public", row.photos[0])).size;
    assert.ok(size > 1000 && size < 60_000, `${row.photos[0]} is a sensible size (${size})`);
  }
  assert.equal(photoFor(config, { n: 3, photo: "/uploads/other.svg" }), "/uploads/other.svg", "a profile can still set its own");
  assert.equal(photoFor({ photo: "/uploads/sample.svg" }, { n: 3 }), "/uploads/sample.svg", "and the old single picture still works");
});

test("the files are plain, safe SVG at 4:5 and match what the generator makes (a re-run changes nothing)", () => {
  for (const profile of config.profiles) {
    const text = readFileSync(join(ROOT, "public", "uploads", `demo-${profile.n}.svg`), "utf8");
    assert.match(text, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="480" height="600"/);
    assert.match(text, /viewBox="50 62 380 475"/, "4:5");
    assert.doesNotMatch(text, /<script|<image|<foreignObject|href=|\bon\w+=|javascript:/i, "no scripts or outside references");
    assert.equal(text, renderAvatar(profile).svg + "\n", `demo-${profile.n}.svg is out of date; run npm run avatars:demo`);
  }
  assert.deepEqual(listed, config.profiles.map((p) => renderAvatar(p).traits), "demo-avatars.json is out of date; run npm run avatars:demo");
});

test("pictures match the profile's gender", () => {
  for (const t of listed) {
    if (t.gender === "man") assert.ok(!WOMEN_ONLY.includes(style(t)), `${t.name}: ${t.hair}`);
    else assert.ok(!/beard|stubble/.test(t.extras), `${t.name} (${t.gender}) has no beard`);
  }
  assert.ok(listed.filter((t) => t.gender === "woman").some((t) => /long|bob|bun/.test(t.hair)), "women get long hair, bobs and buns");
  assert.ok(listed.filter((t) => t.gender === "man").some((t) => /stubble|beard/.test(t.extras)), "some men have beards");
});

test("hair, eyes, face shape and skin tone are varied, and a profile always gets the same picture", () => {
  const distinct = (key) => new Set(listed.map((t) => t[key])).size;
  assert.ok(distinct("eyes") >= 5, "eye colours");
  assert.ok(distinct("face") >= 5, "face shapes");
  assert.ok(distinct("skin") >= 5, "skin tones");
  assert.ok(new Set(listed.map((t) => t.hair.split(", ")[0])).size >= 7, "hair colours");
  assert.ok(new Set(listed.map(style)).size >= 10, "hair lengths and styles");
  assert.equal(renderAvatar(config.profiles[3]).svg, renderAvatar(config.profiles[3]).svg);
  assert.notEqual(renderAvatar(config.profiles[3]).svg, renderAvatar(config.profiles[4]).svg);
  assert.ok(listed.filter((t) => t.age >= 52).some((t) => /grey/.test(t.hair)), "older profiles can be grey");
});
