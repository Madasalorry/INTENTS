import { createFileRoute } from "@tanstack/react-router";
import { emailAllowed, isEmailAuthPath, isEmailSendPath, requestEmail } from "@/lib/auth/allowlist";
import { forwardLegacyCallback } from "@/lib/auth/legacy-callback";
import { auth } from "@/lib/auth/server";
import { t } from "@/lib/copy";

// Demo allowlist (DEMO_ALLOWED_EMAIL): refuse email sign-up and sign-in for
// anyone else before Better Auth creates an account or a session. Any other
// session (e.g. an older one) is still refused by requireUserId.
async function guardedPost(request: Request): Promise<Response> {
  const legacy = forwardLegacyCallback(request);
  if (legacy) return auth.handler(legacy);
  const pathname = new URL(request.url).pathname;
  if (isEmailSendPath(pathname)) {
    // Reset and verification mail go only to allowed addresses. The reply is the
    // same either way, so it does not reveal who has an account.
    const body = await request.clone().json().catch(() => null);
    if (!emailAllowed(requestEmail(pathname, body), process.env.DEMO_ALLOWED_EMAIL, process.env.DEMO_MODE, process.env.OPEN_TESTING_MODE)) {
      return Response.json({ status: true });
    }
    return auth.handler(request);
  }
  if (!isEmailAuthPath(pathname)) return auth.handler(request);
  const method = pathname.endsWith("/sign-up/email") ? "sign_up" : "sign_in";
  const body = await request.clone().json().catch(() => null);
  const email = requestEmail(pathname, body);
  if (!emailAllowed(email, process.env.DEMO_ALLOWED_EMAIL, process.env.DEMO_MODE, process.env.OPEN_TESTING_MODE)) {
    await noteSignIn("sign_in_failed", { method, reason: "not_allowed" });
    return Response.json({ code: "NOT_ALLOWED", message: t("loginNotAllowed") }, { status: 403 });
  }
  const response = await auth.handler(request);
  if (response.ok) {
    const result = await response.clone().json().catch(() => null);
    await noteSignIn("sign_in", { user_id: result?.user?.id ?? null, method });
  } else {
    await noteSignIn("sign_in_failed", { method, reason: response.status === 401 ? "bad_credentials" : `status_${response.status}` });
  }
  return response;
}

// Demo Stage D analytics: ids and reasons only, never the email or password.
// A failed write must not break sign-in.
async function noteSignIn(name: string, props: Record<string, unknown>) {
  try {
    const { getSql } = await import("@/lib/db");
    const { record } = await import("@/lib/intents-events");
    const sql = await getSql();
    await record(sql.query.bind(sql), name, props);
  } catch {
    // analytics is best effort here
  }
}

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }) => auth.handler(forwardLegacyCallback(request) ?? request),
      POST: ({ request }) => guardedPost(request),
    },
  },
});
