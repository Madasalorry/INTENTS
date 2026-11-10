// Design Playground only: the redesign row's order and the Discover (redesign) label (owner, 2026-11-10).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const types = readFileSync(join(SRC, "lib/playground/types.ts"), "utf8");
const stage = readFileSync(join(SRC, "components/playground/preview/preview-stage.tsx"), "utf8");
const ids = [...types.slice(types.indexOf("SCREEN_IDS = ["), types.indexOf("] as const")).matchAll(/^\s*"([a-z-]+)",/gm)].map((m) => m[1]);

test("redesign row runs Landing > Onboarding > You > Discover > Inbox > Chat, then the entry screens", () => {
  const row = ids.slice(ids.indexOf("landing-redesign"));
  assert.deepEqual(row, ["landing-redesign", "onboarding-redesign", "you-redesign", "discovery", "inbox-redesign", "chat-redesign", "signin-redesign", "notice-redesign", "express-redesign"]);
  assert.deepEqual(ids.slice(0, 7), ["landing", "onboarding", "discover", "inbox", "chat", "you", "kit"], "the live row is unchanged");
});

test("the Discovery tab is labelled Discover (redesign); its id is unchanged so saved state loads", () => {
  assert.match(stage, /discovery: "Discover \(redesign\)",/);
  assert.doesNotMatch(stage, /: "Discovery",/);
});
