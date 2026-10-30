/**
 * Local email/password sign-in (this app's Better Auth DB — not the broker).
 *
 * On for the demo (Stage C3, F-05): `npm run dev:auth` and the hosted demo sign
 * in with email and password, limited by `DEMO_ALLOWED_EMAIL` (./allowlist).
 * `npm run dev` stays in dev-user mode (auth off), so this has no effect there.
 *
 * Email verification and password reset send mail through ./mailer.server.
 * Verification is required to sign in only when mail is configured
 * (`RESEND_API_KEY` and `MAIL_FROM`), so local runs without a mail provider
 * still work and print the links on the server.
 */
import { mailConfigured, sendMail } from "./mailer.server";

export const emailAndPasswordEnabled = true;

export const emailAndPasswordOptions = {
  enabled: true,
  requireEmailVerification: mailConfigured(),
  sendResetPassword: async ({ user, url }: { user: { email: string }; url: string }) => {
    await sendMail(
      user.email,
      "Reset your Intent password",
      `Use this link to choose a new password:\n\n${url}\n\nIf you didn't ask for this, ignore this email.`,
    );
  },
};

export const emailVerificationOptions = {
  sendOnSignUp: true,
  sendOnSignIn: true,
  autoSignInAfterVerification: true,
  sendVerificationEmail: async ({ user, url }: { user: { email: string }; url: string }) => {
    await sendMail(
      user.email,
      "Confirm your Intent email",
      `Use this link to confirm your email:\n\n${url}\n\nIf you didn't create an account, ignore this email.`,
    );
  },
};
