import { getRequest } from "@tanstack/react-start/server";
import { gateIdentityEnabled } from "./gate-identity.server";
import { demoModeOn, emailAllowed, ownerAllowed } from "./allowlist";
import { auth, authConfigured } from "./server";

/**
 * Server-side session resolution (server-only).
 *
 * Because this app runs its OWN Better Auth at same-origin `/api/auth/*`, the
 * session cookie is sent with every request to this app — server functions AND
 * SSR loaders included. So we resolve the user straight from the request cookies
 * via `auth.api.getSession` (no client-minted JWT needed). Never trust a
 * client-supplied user id — only the result of this verification.
 */

/** True when a real database is configured server-side. */
const databaseConfigured = Boolean(process.env.DATABASE_URL?.trim());

/** Re-export so callers can branch on it without importing `server.ts`. */
export { authConfigured };

if (databaseConfigured && !authConfigured) {
  console.error(
    "[auth] DATABASE_URL is set but auth is disabled (VITE_AUTH_ENABLED=false) " +
      "— requireUserId() will reject every request (fail closed) rather than " +
      "share one dev user on a real database.",
  );
}

/** Dev fallback user id, used only when auth is disabled (VITE_AUTH_ENABLED=false). */
export const DEV_USER_ID = "dev-user";

/**
 * Thrown by `requireUserId` when the caller has no valid session. Carries
 * `status: 401`; the message is a stable contract — match
 * `err.message === "Unauthorized"` client-side to send the visitor to sign-in.
 */
export class UnauthorizedError extends Error {
  readonly status = 401;
  constructor() {
    super("Unauthorized");
    this.name = "UnauthorizedError";
  }
}

/**
 * Thrown by `requireUserId` when the caller is signed in but not on the demo
 * allowlist (`DEMO_ALLOWED_EMAIL`, see `./allowlist`). Carries `status: 403`;
 * match `err.message === "Forbidden"` client-side.
 */
export class ForbiddenError extends Error {
  readonly status = 403;
  constructor() {
    super("Forbidden");
    this.name = "ForbiddenError";
  }
}

export type VerifiedUser = { id: string; email: string | null };

/**
 * Whether the account row still exists. The login library trusts its session cookie for a few minutes
 * without asking the database (session.cookieCache), so a person who has just been deleted could carry
 * on, or re-create their profile under the old id, until it expires. Checking the row on every call
 * ends that at once. If the database cannot answer, the request fails on its own queries anyway.
 */
export async function authAccountExists(userId: string): Promise<boolean> {
  try {
    const { getSql } = await import("@/lib/db");
    const rows = await (await getSql()).query(`select 1 from "user" where id = $1`, [userId]);
    return rows.length > 0;
  } catch (error) {
    console.error("[auth] could not check the account row:", error instanceof Error ? error.message : error);
    return true;
  }
}

/**
 * Resolve the signed-in user from the current request, or `null` when auth isn't
 * configured / nobody is signed in. Safe to call from server functions and SSR
 * loaders.
 *
 * `bearerToken` is for the LIVE PREVIEW: the app runs in a partitioned iframe
 * whose cookies don't reach the server, so `authMiddleware` forwards the session
 * as a bearer token, which we present as `Authorization: Bearer …` (the `bearer`
 * plugin resolves it). When deployed no token is passed and the cookie is used.
 */
export async function getSessionUser(
  bearerToken?: string,
): Promise<VerifiedUser | null> {
  if (!authConfigured && !gateIdentityEnabled()) return null;
  const request = getRequest();
  if (!request) return null;
  let headers = request.headers;
  if (bearerToken) {
    headers = new Headers(request.headers);
    headers.set("Authorization", `Bearer ${bearerToken}`);
  }
  const session = await auth.api.getSession({ headers });
  if (!session?.user) return null;
  return { id: session.user.id, email: session.user.email ?? null };
}

/**
 * Resolve the current user id for a server function, or throw when unauthorized.
 * Prefer `authMiddleware` (`./middleware`), which calls this for you.
 * - Auth enabled -> the verified session user id; throws
 *   `UnauthorizedError` when signed out. Works in the sandbox preview too (real
 *   sign-in via the baked preview client).
 * - Auth disabled (`VITE_AUTH_ENABLED=false`) + `DATABASE_URL` set -> throw (fail
 *   closed): one shared dev user on a real database would let every visitor
 *   read/write everyone's rows.
 * - Signed in but not on the demo allowlist -> throws `ForbiddenError`.
 * - Auth disabled + no database -> the shared dev user id.
 */
export async function requireUserId(bearerToken?: string): Promise<string> {
  if (!authConfigured && !gateIdentityEnabled()) {
    if (databaseConfigured) {
      throw new Error(
        "Auth is disabled (VITE_AUTH_ENABLED=false) but DATABASE_URL is set — " +
          "refusing to fall back to the shared dev user against a real database.",
      );
    }
    return DEV_USER_ID;
  }
  const user = await getSessionUser(bearerToken);
  if (!user) throw new UnauthorizedError();
  // Demo allowlist: checked here, on the server, for every caller.
  if (!emailAllowed(user.email, process.env.DEMO_ALLOWED_EMAIL, process.env.DEMO_MODE, process.env.OPEN_TESTING_MODE)) {
    throw new ForbiddenError();
  }
  if (!(await authAccountExists(user.id))) throw new UnauthorizedError();
  return user.id;
}

/**
 * Demo Stage D: the current session's id for analytics (`session_start` and the
 * de-duplication keys). Better Auth's session id when signed in; "dev" in
 * dev-user mode; null when signed out. Never the session token.
 */
const sessionIdByRequest = new WeakMap<object, Promise<string | null>>();

export async function currentSessionId(bearerToken?: string): Promise<string | null> {
  if (!authConfigured && !gateIdentityEnabled()) return "dev";
  const request = getRequest();
  if (!request) return null;
  // Looked up once per request: a handler records several events, and each used to cost a
  // session read. A request carries one session, so the answer cannot differ within it.
  const key = request as object;
  const cached = sessionIdByRequest.get(key);
  if (cached && !bearerToken) return cached;
  let headers = request.headers;
  if (bearerToken) {
    headers = new Headers(request.headers);
    headers.set("Authorization", `Bearer ${bearerToken}`);
  }
  const lookup = Promise.resolve(auth.api.getSession({ headers })).then((session) => session?.session?.id ?? null);
  if (!bearerToken) sessionIdByRequest.set(key, lookup);
  return lookup;
}

/**
 * Owner "act as" (god-mode, testing only; CLAUDE.md). Owner-only AND `DEMO_MODE=true`, so the
 * admin surface and impersonation can never be reached on a public build (fail closed). Builds on
 * `requireOwner`; returns the owner's real id.
 */
export async function requireGodMode(bearerToken?: string): Promise<string> {
  if (!demoModeOn(process.env.DEMO_MODE)) throw new ForbiddenError();
  return requireOwner(bearerToken);
}

/**
 * Owner "act as": when the verified caller is the owner and `DEMO_MODE` is on, the request runs as
 * the chosen `actAs` account, so every normal screen and action behaves as that person — through the
 * same server functions, so tokens, costs, 409s, expiry and one-match-per-pair still apply (no
 * bypass). The real owner id is kept request-scoped (`currentImpersonatedBy`) so events can be
 * tagged. For anyone else, or outside demo mode, `actAs` is ignored and the real caller is used.
 */
const impersonatorByRequest = new WeakMap<object, string>();

/** The owner id when this request is an owner "act as", else null. Request-scoped. */
export function currentImpersonatedBy(): string | null {
  const request = getRequest();
  if (!request) return null;
  return impersonatorByRequest.get(request as object) ?? null;
}

/**
 * Resolve the id a server function should run as, honouring owner "act as" only when allowed. The
 * real caller is always verified first (allowlist, account row); `actAs` is honoured only when
 * `DEMO_MODE` is on and the verified caller is the owner. The target account is not re-checked for
 * existence on purpose: the owner may act as any profile, including the scripted `sample-*` /
 * `demo-*` ones that have no `user` row.
 */
export async function resolveCallerId(bearerToken?: string, actAs?: string): Promise<string> {
  const callerId = await requireUserId(bearerToken);
  if (!actAs || actAs === callerId) return callerId;
  if (!demoModeOn(process.env.DEMO_MODE)) return callerId;
  const user = await getSessionUser(bearerToken);
  if (!user || !ownerAllowed(user.email, process.env.DEMO_OWNER_EMAIL, process.env.DEMO_ALLOWED_EMAIL)) {
    return callerId;
  }
  // 2026-11-17 (owner decision): god-mode drives the demo profiles only. Real testers are
  // off-limits, checked here — the one place `actAs` is actually honoured — not only hidden
  // from the /admin/god picker, so a hand-crafted `actAs` can't reach a real account either.
  if (!(await isSampleProfile(actAs))) return callerId;
  const request = getRequest();
  if (request) impersonatorByRequest.set(request as object, callerId);
  return actAs;
}

async function isSampleProfile(userId: string): Promise<boolean> {
  try {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const rows = await sql<{ is_sample: boolean }>`select is_sample from profiles where user_id = ${userId}`;
    return rows[0]?.is_sample === true;
  } catch {
    // Any failure (DB unreachable, bad id) must refuse, not silently grant god-mode.
    return false;
  }
}

/**
 * Demo Stage D2: owner-only pages (analytics dashboard and CSV). Stricter than
 * `requireUserId`: the caller must be the owner, not just an allowed tester. The owner is
 * `DEMO_OWNER_EMAIL`; if that is unset, the single email on `DEMO_ALLOWED_EMAIL` (see
 * `ownerAllowed`). Several testers and no owner set means no one gets in. The caller must also
 * pass the allowlist. Dev-user mode (auth off, no database) is allowed, as there is only the
 * one local user.
 */
export async function requireOwner(bearerToken?: string): Promise<string> {
  if (!authConfigured && !gateIdentityEnabled()) return requireUserId(bearerToken);
  const user = await getSessionUser(bearerToken);
  if (!user) throw new UnauthorizedError();
  if (
    !emailAllowed(user.email, process.env.DEMO_ALLOWED_EMAIL, "true") ||
    !ownerAllowed(user.email, process.env.DEMO_OWNER_EMAIL, process.env.DEMO_ALLOWED_EMAIL)
  ) {
    throw new ForbiddenError();
  }
  if (!(await authAccountExists(user.id))) throw new UnauthorizedError();
  return user.id;
}
