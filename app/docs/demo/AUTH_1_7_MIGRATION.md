# better-auth 1.6 → 1.7 migration plan

Status: **done 2026-11-09** (`better-auth` ~1.7.15). Option 1 below was taken: the broker still
sees `/api/auth/oauth2/callback/<id>`. `src/lib/auth/legacy-callback.ts` sets each Grok
provider's `callbackPath` to that address (`keepLegacyCallback`, used in `server.ts`) and
`routes/api/auth/$.ts` forwards requests arriving there to the core `/api/auth/callback/<id>`
(`forwardLegacyCallback`). Covered by `scripts/legacy-callback.test.mjs`. The manual Grok
live-preview popup check below still has to be done by hand.

## What 1.7 changes for us

Found by a trial install of 1.7.15 (typecheck failed; reverted):

| 1.6 (today) | 1.7 | Where we use it |
|---|---|---|
| Client plugin `genericOAuthClient()` from `better-auth/client/plugins` | Removed. Generic OAuth providers become ordinary social providers. | `src/lib/auth/client.ts` (`createAuthClient` plugins) |
| `authClient.signIn.oauth2({ providerId, … })` | `authClient.signIn.social({ provider, … })` | `src/lib/auth/client.ts`, `signIn()` (deployed path) |
| `auth.api.signInWithOAuth2({ body: { providerId, … } })` | `auth.api.signInSocial({ body: { provider, … } })` | `src/lib/auth/popup.server.ts` (live-preview popup) |
| Callback `/api/auth/oauth2/callback/:providerId` | Core callback `/api/auth/callback/:id` | `preview.ts`, `providers.ts` comments, and **the broker's redirect-URI allowlist** |
| Server plugin `genericOAuth` from `better-auth/plugins` | Still exported (also at `better-auth/plugins/generic-oauth`) | `src/lib/auth/server.ts`: likely unchanged |

## The one external dependency: the callback address

The Grok OAuth broker only accepts redirect URIs matching
`https://*.grok-sandbox.com/api/auth/oauth2/callback/*` (`src/lib/auth/preview.ts`). We can't change
that list from this repo. Two ways through:

1. **Keep the old address (recommended).** 1.7's provider config accepts `redirectURI`. Set it to
   the old `/api/auth/oauth2/callback/<id>` and add a small route that forwards that path to the
   core `/api/auth/callback/<id>` handler, query string intact. The broker sees no change.
2. **Move to the new address.** Ask the broker owner to allow `/api/auth/callback/*` as well. Swap
   only after it is live, and keep both allowed during the switch.

Email and password sign-in (the hosted demo, `DEMO_ALLOWED_EMAIL`) doesn't use OAuth and isn't
affected by this, but it must be re-tested.

## Steps (one PR, in order)

1. Branch from `main`. `npm install better-auth@~1.7.15`.
2. `client.ts`: drop `genericOAuthClient()`. Swap `signIn.oauth2({ providerId })` for
   `signIn.social({ provider: providerId })`, keeping `callbackURL` and `errorCallbackURL`.
3. `popup.server.ts`: swap `signInWithOAuth2` for `signInSocial` (same body, `provider` instead of
   `providerId`). Keep forwarding `request.headers` (the dynamic preview origin).
4. `server.ts`: confirm `genericOAuth({ config })` still type-checks. Add `redirectURI` per provider
   (option 1) and the forwarding route for `/api/auth/oauth2/callback/:id`.
5. Update the comments in `preview.ts` and `providers.ts` that name the callback path.
6. Leave rate limiting as it is (default in-memory). Don't add `rateLimit.storage: "database"` as
   part of this work.

## Checks before merging

- `npm run typecheck`, `npm run check:auth` (the auth invariant), `npm test` (includes
  `allowlist`, `gate-identity`, `sign-in-gate` tests).
- `npm run test:e2e`: `01-auth` (sign-in, allowlist, outsider refused, sign-out), owner-only
  dashboard and CSV, and every journey that signs testers in.
- **Manual, can't be automated here:** in a Grok live preview, sign in through the popup with
  each provider in `providers.ts`. Confirm the broker accepts the redirect URI, the popup closes,
  the bearer token is captured, and switching providers switches identity. Then sign out.
- After deploy: sign in on the hosted demo with an allowed email; confirm an outsider is refused.
- `npm audit`: the `better-auth` items are gone; only dev-only `eslint` items remain.

## Undo

Revert the PR. The upgrade changes no database tables we rely on beyond what 1.6 had. Confirm
with `npm run db:migrate` on a throwaway database during the PR, and note any Better Auth schema
change in `app/docs/ROLLBACK.md`.

## Do it when

- the sign-in code is next touched, or
- before turning on OAuth Proxy, Magic Link, Device Authorization or database-stored rate limits
  (these would make the deferred advisories apply).
