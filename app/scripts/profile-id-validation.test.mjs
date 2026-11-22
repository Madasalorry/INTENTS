// Profile ids are not UUIDs (better-auth ids, gate `sub`, `sample-*`), so every server function that
// takes one validates it with the shared `profileId` check in intents.functions.ts (CLAUDE.md).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(join(APP, "src/lib/intents.functions.ts"), "utf8");

// Build the check from the source line itself, so the test can never drift from the real rule.
const line = source.match(/^const profileId = z\.string\(\)\.regex\((\/.*\/)\);$/m);
assert.ok(line, "profileId is defined as a z.string().regex(...)");
const rule = new RegExp(line[1].slice(1, -1));

test("the profileId rule accepts every id shape the app uses and refuses the rest", () => {
  for (const ok of ["sample-12", "demo-3", "9aGx3kQmZ1pL0vYt", "auth0|abc123", "11111111-2222-3333-4444-555555555555", "a".repeat(128)])
    assert.match(ok, rule, ok);
  for (const bad of ["", " ", "has space", "tab\there", "new\nline", "é", "a".repeat(129)])
    assert.doesNotMatch(bad, rule, JSON.stringify(bad));
});

test("sendInterest, blockPerson and reportPerson validate the other person's id with it", () => {
  assert.match(source, /const interestSchema = z\.object\(\{\s*recipientId: profileId,/);
  const block = source.slice(source.indexOf("export const blockPerson"), source.indexOf("export const reportPerson"));
  assert.match(block, /otherId: profileId\.parse\(input\.otherId\)/);
  const report = source.slice(source.indexOf("export const reportPerson"), source.indexOf("export const reportPerson") + 700);
  assert.match(report, /otherId: profileId\.parse\(input\.otherId\)/);
  assert.doesNotMatch(source, /recipientId: z\.string\(\)\.min\(1\)/, "no unbounded recipient id");
});
