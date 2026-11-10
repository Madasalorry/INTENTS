// Live Inbox redesign (owner 2026-11-10): the sender's photo in a plain decorative ring, name, city and the
// badge; no level, cost, score or data-driven ring reaches the recipient.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const read = (rel) => readFileSync(join(SRC, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

test("listInbox adds only the sender's first photo; still no level, cost or score", () => {
  const fns = strip(read("lib/intents.functions.ts"));
  const start = fns.indexOf("export const listInbox");
  const body = fns.slice(start, fns.indexOf("export const", start + 10));
  assert.match(body, /photo: typeof row\.photo === "string" \? row\.photo : null/);
  assert.match(body, /badge: badgeWord\(row\.level, viewerMode\)/);
  assert.match(body, /\.map\(\(\{ sort: _sort, created_at: _created, \.\.\.item \}\) => item\)/);
  assert.doesNotMatch(body, /level: row\.level|cost:|ring:/);
  assert.match(read("lib/intents-discover.ts"), /p\.photos->>0 as photo, i\.sender_id/);
});

test("the card shows the photo in a plain ring (no segments, no data) and keeps every action", () => {
  const card = strip(read("components/screens/inbox.tsx"));
  const body = card.slice(card.indexOf("export function InboxCard"));
  assert.match(body, /item\.sender\.photo \?/);
  assert.match(body, /rounded-full border-2 border-accent/);
  assert.doesNotMatch(body, /DiscoverRing|ringParts|<svg|%/);
  for (const k of ["openProfile", "notForMe", "expressInterestBack", "block", "report"]) assert.match(body, new RegExp(`"${k}"`), k);
  assert.match(body, /\{item\.badge\}/);
});
