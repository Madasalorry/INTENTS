/**
 * Local email/password sign-in (this app's Better Auth DB — not the broker).
 *
 * On for the demo (Stage C3, F-05): `npm run dev:auth` and the hosted demo sign
 * in with email and password, limited by `DEMO_ALLOWED_EMAIL` (./allowlist).
 * `npm run dev` stays in dev-user mode (auth off), so this has no effect there.
 *
 * Originally off by default. To enable: set `emailAndPasswordEnabled` to `true` below,
 * then build sign-up / sign-in forms with `authClient.signUp.email` /
 * `authClient.signIn.email` from `@/lib/auth/client` (see the auth skill).
 *
 * Do NOT edit `server.ts` for this — that file is frozen pre-wired config.
 */
export const emailAndPasswordEnabled = true;
