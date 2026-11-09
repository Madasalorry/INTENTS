// The owner's 2026-11-09 decisions, recorded in the locked docs: the Chat match card shows only your own
// level (Low / Medium / High), and the You screen may show a private 7-day graph of your own tokens per day.
// These checks keep the docs, CLAUDE.md and the playground in step. File reads only.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(APP, rel), "utf8");
const d12 = read("docs/12_COPY_RULES.md");
const d13 = read("docs/13_MATCH_LOGIC.md");
const d15 = read("docs/15_NO_BID_DESIGN_RULES.md");
const claude = readFileSync(join(APP, "..", "CLAUDE.md"), "utf8");
const chat = read("src/components/playground/ChatPlayground.tsx");

test("docs/13: the match screen shows only your own level, and says so as a revision (the Gate)", () => {
  const step = d13.slice(d13.indexOf("## How a match is created"), d13.indexOf("A’s original tokens stay spent"));
  assert.doesNotMatch(step, /both badges\./, "the old 'both badges' line is gone");
  assert.match(step, /only their own level/);
  assert.match(step, /Nobody sees the other person’s level/);
  assert.match(step, /Low = Interested, Medium = Highly interested, High = Strong interest/);
  assert.match(d13, /Revised 2026-11-09 by owner \(Chat match card\)/);
  assert.match(d13, /This revision is the Gate for this change/);
});

test("docs/12: the Match section shows only your own level; Low / Medium / High is limited to that card; Spent stays banned", () => {
  const match = d12.slice(d12.indexOf("## Match"), d12.indexOf("**Button:** Say hello"));
  assert.match(match, /Show only \*\*your own\*\* level/);
  assert.match(match, /Never show the other person’s level/);
  assert.doesNotMatch(match, /Show both badges by name\.(?! \(Revised)/, "the old line is only kept inside the revision note");
  assert.match(d12, /Low \/ Medium \/ High \(owner decision 2026-11-09\)/);
  assert.match(d12, /They never replace the badge words in the sender's level picker, the Inbox or the Dismissed list/);
  assert.match(d12, /no Maximum, Gold, Boost, Top, Bid, Spent/, "Spent is still banned");
  assert.match(d12, /"Spent" stays banned/);
});

test("docs/15: A6 allows Low / Medium / High only on the Chat card; A10 allows the private 7-day graph, with its limits", () => {
  assert.match(d15, /Revised 2026-11-09 by owner:\*\* A6/);
  const a6 = d15.slice(d15.indexOf("6. **Badges are words"), d15.indexOf("7. **The badge doesn't outrank"));
  assert.match(a6, /Low \/ Medium \/ High/);
  assert.match(a6, /appear nowhere else and are shown to no one else/);
  const a10 = d15.slice(d15.indexOf("10. **The sender's view is private"), d15.indexOf("11. **Safety is quiet"));
  assert.match(a10, /last 7 days/);
  assert.match(a10, /tokens per day, 0 to the daily limit of 10/);
  assert.match(a10, /only to you/);
  assert.match(a10, /never the word "Spent"/);
  assert.match(a10, /never appears on the recipient's side/);
  // The rule for recipients is untouched.
  assert.match(d15, /1\. \*\*No numbers on the recipient's side\.\*\*/);
  assert.match(d15, /8\. \*\*No compatibility scores\.\*\*/);
});

test("docs/08 and docs/11 no longer say the match screen shows both badges", () => {
  assert.doesNotMatch(read("docs/08_USER_FLOWS_MVP.md"), /both badges shown/);
  assert.doesNotMatch(read("docs/11_MVP_FEATURE_CHECKLIST.md"), /Match screen shows both badges/);
  assert.match(read("docs/11_MVP_FEATURE_CHECKLIST.md"), /only your own level \(Low, Medium or High\)/);
});

test("CLAUDE.md has the fixed rule, says the live app does not do it yet, and reminds the privacy review", () => {
  assert.match(claude, /Chat match card \(owner decision 2026-11-09/);
  assert.match(claude, /Low = Interested, Medium = Highly interested, High = Strong interest/);
  assert.match(claude, /Built so far: the live Chat card/);
  assert.match(claude, /Not built yet: the You graph/);
  assert.match(claude, /the final notice should also say that your own recent allocations are shown back to you/);
  assert.match(claude, /The badge words stay locked everywhere else/);
});

test("the playground's tier mapping is the one the docs define", () => {
  assert.match(chat, /levelStandard:\s*"Low",\s*levelHigh:\s*"Medium",\s*levelStrong:\s*"High"/);
  assert.match(chat, /Settled by owner decision 2026-11-09/);
  assert.doesNotMatch(chat, /must be settled/);
});

test("the live Chat card now follows the rule: your own tier only, no other-person level", () => {
  const live = read("src/components/screens/chat.tsx");
  assert.doesNotMatch(live, /their_badge/, "the other person's level is gone from the live card");
  assert.match(live, /my_tier/);
});
