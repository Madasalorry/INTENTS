// Demo Stage C3: the owner-only allowlist (src/lib/auth/allowlist.ts).
// The live sign-up / API / photo checks are recorded in docs/demo/WORKLOG.md.
import assert from "node:assert/strict";
import { test } from "node:test";
import { emailAllowed, isEmailAuthPath, parseAllowlist, requestEmail } from "../src/lib/auth/allowlist.ts";

const OWNER = "owner@example.test";

test("the listed email is allowed, in any case and with spaces", () => {
  assert.equal(emailAllowed(OWNER, OWNER, "true"), true);
  assert.equal(emailAllowed(" Owner@Example.TEST ", OWNER, "true"), true);
  assert.deepEqual(parseAllowlist(" a@x.test, ,B@x.test "), ["a@x.test", "b@x.test"]);
  assert.equal(emailAllowed("b@x.test", "a@x.test,b@x.test", "true"), true);
});

test("any other email, or none, is refused when a list is set", () => {
  for (const mode of ["true", undefined]) {
    assert.equal(emailAllowed("someone@example.test", OWNER, mode), false);
    assert.equal(emailAllowed(null, OWNER, mode), false);
    assert.equal(emailAllowed("", OWNER, mode), false);
    assert.equal(emailAllowed("owner@example.test.evil", OWNER, mode), false);
  }
});

test("demo mode with no list lets no one in (fail closed); outside demo mode no list means no limit", () => {
  assert.equal(emailAllowed(OWNER, undefined, "true"), false);
  assert.equal(emailAllowed(OWNER, "  ", "true"), false);
  assert.equal(emailAllowed(OWNER, undefined, undefined), true);
  assert.equal(emailAllowed(OWNER, undefined, "false"), true);
});

test("the sign-up and sign-in guard reads the email only on those two endpoints", () => {
  assert.equal(isEmailAuthPath("/api/auth/sign-up/email"), true);
  assert.equal(isEmailAuthPath("/api/auth/sign-in/email"), true);
  assert.equal(isEmailAuthPath("/api/auth/get-session"), false);
  assert.equal(requestEmail("/api/auth/sign-up/email", { email: OWNER }), OWNER);
  assert.equal(requestEmail("/api/auth/sign-up/email", { email: 42 }), null);
  assert.equal(requestEmail("/api/auth/sign-in/email", null), null);
  assert.equal(requestEmail("/api/auth/sign-out", { email: OWNER }), undefined);
});
