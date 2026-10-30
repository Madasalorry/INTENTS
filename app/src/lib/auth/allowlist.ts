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
): boolean {
  const list = parseAllowlist(allowRaw);
  if (list.length === 0) return !demoModeOn(demoMode);
  return Boolean(email) && list.includes(String(email).trim().toLowerCase());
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
