// The app's wording lives in src/lib/copy.ts. These checks keep the lookup honest.
import assert from "node:assert/strict";
import { test } from "node:test";
import { COPY, t } from "../src/lib/copy.ts";

test("t fills placeholders and leaves plain wording unchanged", () => {
  assert.equal(t("tokensToday", { n: 7 }), "7 INTENTS today");
  assert.equal(t("reportTitle", { name: "Sam" }), "Report Sam");
  assert.equal(t("dealbreakerOnly", { intent: "Dating" }), "Dating only");
  assert.equal(t("matchTitle"), "It’s a match");
});

test("every placeholder in the wording is a simple {name}", () => {
  for (const [key, text] of Object.entries(COPY.standard)) {
    const braces = text.match(/[{}]/g)?.length ?? 0;
    const placeholders = text.match(/\{\w+\}/g)?.length ?? 0;
    assert.equal(braces, placeholders * 2, `${key} has a malformed placeholder`);
  }
});

test("display copy never uses 'token' or 'tokens' — always INTENT / INTENTS", () => {
  const banned = /\btoken(s)?\b/i;
  for (const [key, text] of Object.entries(COPY.standard)) {
    // Allow backend event names like tokens_spent inside explanatory dashboard copy
    const cleaned = text.replace(/\btokens_spent\b/g, "");
    assert.equal(banned.test(cleaned), false, `${key} contains banned word "token(s)": "${text}"`);
  }
});

test("recipient-facing badge words stay the locked words", () => {
  assert.deepEqual(
    [COPY.standard.levelStandard, COPY.standard.levelHigh, COPY.standard.levelStrong],
    ["Interested", "Highly interested", "Strong interest"],
  );
});

test("the Chat tier words stay Low / Medium / High (owner decision 2026-11-09)", () => {
  assert.deepEqual(
    [COPY.standard.tierLow, COPY.standard.tierMedium, COPY.standard.tierHigh],
    ["Low", "Medium", "High"],
  );
});

test("the You graph wording stays within the rules: exact title, no Spent, totals or levels", () => {
  // Owner decision 2026-11-26: renamed from "Recent intent allocations".
  assert.equal(COPY.standard.allocationsTitle, "Recent activity");
  const keys = Object.keys(COPY.standard).filter((key) => key.startsWith("allocations"));
  assert.ok(keys.length >= 5, "the allocations keys exist");
  for (const key of keys) {
    const text = COPY.standard[key];
    assert.doesNotMatch(text, /\bspent\b|\btotal\b|\blevel\b|\blow\b|\bmedium\b|\bhigh\b|interested|strong/i, `${key}: "${text}"`);
  }
});
