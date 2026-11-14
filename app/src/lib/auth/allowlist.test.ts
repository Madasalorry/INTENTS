import assert from "node:assert/strict";
import { test } from "node:test";
import { emailAllowed, isEmailSendPath, ownerAllowed, requestEmail } from "./allowlist.ts";

test("reset and verification paths are gated by email", () => {
  assert.equal(isEmailSendPath("/api/auth/request-password-reset"), true);
  assert.equal(isEmailSendPath("/api/auth/send-verification-email"), true);
  assert.equal(isEmailSendPath("/api/auth/reset-password"), false);
  assert.equal(requestEmail("/api/auth/request-password-reset", { email: "a@b.c" }), "a@b.c");
  assert.equal(requestEmail("/api/auth/get-session", { email: "a@b.c" }), undefined);
});

test("demo mode only mails allowed addresses", () => {
  assert.equal(emailAllowed("me@x.com", "Me@x.com", "true"), true);
  assert.equal(emailAllowed("other@x.com", "me@x.com", "true"), false);
  assert.equal(emailAllowed("me@x.com", "", "true"), false);
});

test("owner: DEMO_OWNER_EMAIL wins, so allowed testers are not owners", () => {
  const allow = "owner@x.com, tester1@x.com, tester2@x.com";
  assert.equal(ownerAllowed("owner@x.com", "owner@x.com", allow), true);
  assert.equal(ownerAllowed(" Owner@X.com ", "owner@x.com", allow), true);
  assert.equal(ownerAllowed("tester1@x.com", "owner@x.com", allow), false);
  assert.equal(ownerAllowed("a@x.com", "a@x.com, b@x.com", allow), true);
  assert.equal(ownerAllowed("b@x.com", "a@x.com, b@x.com", allow), true);
});

test("owner: with no owner set, one allowed email is the owner (today's setup)", () => {
  assert.equal(ownerAllowed("me@x.com", undefined, "me@x.com"), true);
  assert.equal(ownerAllowed("me@x.com", "  ", "Me@x.com"), true);
  assert.equal(ownerAllowed("other@x.com", undefined, "me@x.com"), false);
});

test("owner: several testers and no owner set means no owner (fail closed)", () => {
  assert.equal(ownerAllowed("me@x.com", undefined, "me@x.com, you@x.com"), false);
  assert.equal(ownerAllowed("you@x.com", "", "me@x.com, you@x.com"), false);
});

test("owner: no email, or nothing configured, is never the owner", () => {
  assert.equal(ownerAllowed(null, "me@x.com", "me@x.com"), false);
  assert.equal(ownerAllowed(undefined, undefined, "me@x.com"), false);
  assert.equal(ownerAllowed("me@x.com", undefined, undefined), false);
});

test("open testing mode: anyone with an email is let in, DEMO_ALLOWED_EMAIL ignored; off by default", () => {
  assert.equal(emailAllowed("anyone@x.com", "owner@x.com", "true", "true"), true);
  assert.equal(emailAllowed(null, "owner@x.com", "true", "true"), false, "still needs an email");
  // Unset or anything but "true" behaves exactly as before (production untouched).
  assert.equal(emailAllowed("anyone@x.com", "owner@x.com", "true", undefined), false);
  assert.equal(emailAllowed("anyone@x.com", "owner@x.com", "true", "false"), false);
  assert.equal(emailAllowed("anyone@x.com", "", "true", "TRUE"), false, "exact 'true' only, like demoModeOn");
});
