import assert from "node:assert/strict";
import { test } from "node:test";
import { emailAllowed, isEmailSendPath, requestEmail } from "./allowlist.ts";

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
