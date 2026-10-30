import { createServerFn } from "@tanstack/react-start";

/**
 * Which sign-in methods `/login` shows (demo Stage C3). The Grok provider
 * buttons appear only when a real broker client is configured; otherwise they
 * fail outside Grok's platform, so only email and password is shown.
 */
export const getSignInOptions = createServerFn({ method: "GET" }).handler(async () => ({
  grok: Boolean(process.env.GROK_AUTH_CLIENT_ID?.trim() && process.env.GROK_AUTH_CLIENT_SECRET?.trim()),
}));
