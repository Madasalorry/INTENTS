import { createFileRoute } from "@tanstack/react-router";
import { emailAllowed, isEmailAuthPath, requestEmail } from "@/lib/auth/allowlist";
import { auth } from "@/lib/auth/server";

// Demo allowlist (DEMO_ALLOWED_EMAIL): refuse email sign-up and sign-in for
// anyone else before Better Auth creates an account or a session. Any other
// session (e.g. an older one) is still refused by requireUserId.
async function guardedPost(request: Request): Promise<Response> {
  const pathname = new URL(request.url).pathname;
  if (isEmailAuthPath(pathname)) {
    const body = await request.clone().json().catch(() => null);
    const email = requestEmail(pathname, body);
    if (!emailAllowed(email, process.env.DEMO_ALLOWED_EMAIL, process.env.DEMO_MODE)) {
      return Response.json({ code: "NOT_ALLOWED", message: "This demo is limited to its owner." }, { status: 403 });
    }
  }
  return auth.handler(request);
}

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }) => auth.handler(request),
      POST: ({ request }) => guardedPost(request),
    },
  },
});
