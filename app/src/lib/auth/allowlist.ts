/**
 * Demo Stage C3: the owner-only allowlist (F-05, brief §7).
 *
 * `DEMO_ALLOWED_EMAIL` holds one email, or several separated by commas. Never
 * hardcode the owner's address here. When `DEMO_MODE=true` the list is
 * enforced and an empty list lets no one in (fail closed). Outside demo mode an
 * unset list means no restriction, so `npm run dev:auth` keeps working.
 *
 * Pure: takes the env values as arguments so tests need no server.
 */

export function demoModeOn(demoMode: string | undefined): boolean {
  return demoMode?.trim() === "true";
}

/**
 * A separate, open-testing deployment only (docs/demo/OPEN_TESTING.md): `OPEN_TESTING_MODE=true`
 * lets anyone sign up or sign in, skipping `DEMO_ALLOWED_EMAIL` entirely. Off by default, so the
 * real demo's allowlist is unchanged unless this is explicitly set. Never set this on a deployment
 * whose database holds real testers' data.
 */
export function openTestingOn(openTesting: string | undefined): boolean {
  return openTesting?.trim() === "true";
}

export function parseAllowlist(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

/** True when this email may sign up, sign in and use the app. */
export function emailAllowed(
  email: string | null | undefined,
  allowRaw: string | undefined,
  demoMode: string | undefined,
  openTesting?: string | undefined,
): boolean {
  if (openTestingOn(openTesting)) return Boolean(email);
  const list = parseAllowlist(allowRaw);
  if (list.length === 0) return !demoModeOn(demoMode);
  return Boolean(email) && list.includes(String(email).trim().toLowerCase());
}

/**
 * True when this email may open the owner-only pages (analytics dashboard and CSV).
 *
 * `DEMO_OWNER_EMAIL` (one or more, comma separated) names the owner. Testers are on
 * `DEMO_ALLOWED_EMAIL` but must not see everyone's data. If `DEMO_OWNER_EMAIL` is unset, the
 * old single-owner setup still works: exactly one email on the allowlist is the owner. With
 * several allowed emails and no owner set, no one is the owner (fail closed).
 */
export function ownerAllowed(
  email: string | null | undefined,
  ownerRaw: string | undefined,
  allowRaw: string | undefined,
): boolean {
  if (!email) return false;
  const who = String(email).trim().toLowerCase();
  const owners = parseAllowlist(ownerRaw);
  if (owners.length > 0) return owners.includes(who);
  const allowed = parseAllowlist(allowRaw);
  return allowed.length === 1 && allowed[0] === who;
}

/** True for Better Auth's email sign-up and sign-in endpoints. */
export function isEmailAuthPath(pathname: string): boolean {
  return pathname.endsWith("/sign-up/email") || pathname.endsWith("/sign-in/email");
}

/** True for endpoints that send mail to an address in the body (reset, verify). */
export function isEmailSendPath(pathname: string): boolean {
  return pathname.endsWith("/request-password-reset") || pathname.endsWith("/send-verification-email");
}

/** The email in an email auth or mail-sending request body; null when missing. */
export function requestEmail(pathname: string, body: unknown): string | null | undefined {
  if (!isEmailAuthPath(pathname) && !isEmailSendPath(pathname)) return undefined;
  const email = (body as { email?: unknown } | null)?.email;
  return typeof email === "string" ? email : null;
}
