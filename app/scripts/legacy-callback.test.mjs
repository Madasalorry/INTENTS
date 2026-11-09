// better-auth 1.7: the Grok broker must keep seeing /api/auth/oauth2/callback/<id> (docs/demo/AUTH_1_7_MIGRATION.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { genericOAuth } from "better-auth/plugins";
import { forwardLegacyCallback, keepLegacyCallback } from "../src/lib/auth/legacy-callback.ts";

const BASE = "https://demo-1.grok-sandbox.com";
const ID = "grok-google";

function makeAuth(wrap) {
  const plugin = genericOAuth({
    config: [{
      providerId: ID, clientId: "client", clientSecret: "secret",
      authorizationUrl: "https://broker.example/api/auth/oauth2/authorize",
      tokenUrl: "https://broker.example/api/auth/oauth2/token",
      userInfoUrl: "https://broker.example/api/auth/oauth2/userinfo",
      scopes: ["openid", "profile", "email"],
    }],
  });
  return betterAuth({
    baseURL: BASE,
    secret: "a-test-secret-that-is-long-enough-for-better-auth",
    database: memoryAdapter({ user: [], session: [], account: [], verification: [] }),
    plugins: [wrap ? keepLegacyCallback(plugin, [ID]) : plugin],
  });
}

test("forwardLegacyCallback rewrites only the old callback path and keeps the query", () => {
  const out = forwardLegacyCallback(new Request(`${BASE}/api/auth/oauth2/callback/${ID}?code=c&state=s`));
  assert.equal(out.url, `${BASE}/api/auth/callback/${ID}?code=c&state=s`);
  assert.equal(forwardLegacyCallback(new Request(`${BASE}/api/auth/callback/${ID}`)), null);
  assert.equal(forwardLegacyCallback(new Request(`${BASE}/api/auth/sign-in/email`, { method: "POST" })), null);
  assert.equal(forwardLegacyCallback(new Request(`${BASE}/api/auth/oauth2/callback/a/b`)), null);
});

test("sign-in sends the broker the old redirect address", async () => {
  const res = await makeAuth(true).api.signInSocial({ body: { provider: ID, callbackURL: "/" } });
  const url = new URL(res.url);
  assert.equal(url.origin + url.pathname, "https://broker.example/api/auth/oauth2/authorize");
  assert.equal(url.searchParams.get("redirect_uri"), `${BASE}/api/auth/oauth2/callback/${ID}`);
});

test("without the wrapper, 1.7 would send the new address the broker refuses", async () => {
  const res = await makeAuth(false).api.signInSocial({ body: { provider: ID, callbackURL: "/" } });
  assert.equal(new URL(res.url).searchParams.get("redirect_uri"), `${BASE}/api/auth/callback/${ID}`);
});

test("a callback on the old path reaches the core handler once forwarded", async () => {
  const auth = makeAuth(true);
  const legacy = new Request(`${BASE}/api/auth/oauth2/callback/${ID}?code=c&state=unknown`);
  assert.equal((await auth.handler(legacy.clone())).status, 404, "1.7 has no route there on its own");
  const res = await auth.handler(forwardLegacyCallback(legacy));
  assert.equal(res.status, 302, "handled by the core callback (bad state redirects to the error page)");
  assert.match(res.headers.get("location") ?? "", /error=/);
});
