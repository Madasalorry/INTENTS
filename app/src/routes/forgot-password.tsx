import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import { t } from "@/lib/copy";

export const Route = createFileRoute("/forgot-password")({ component: ForgotPassword });

const inputClass = "min-h-11 w-full rounded-[var(--radius-md,1rem)] border border-line bg-bg px-4 py-3";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    // Same message whatever happens, so this never says who has an account.
    await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" }).catch(() => null);
    setBusy(false);
    setSent(true);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <h1 className="font-display text-3xl leading-tight">{t("forgotTitle")}</h1>
      <p className="mt-4 text-muted">{t("forgotBody")}</p>
      <form onSubmit={submit} className="mt-6 space-y-3 rounded-[var(--radius-lg,1.5rem)] border border-line bg-surface p-4">
        <label className="block text-sm">
          {t("loginEmail")}
          <input className={inputClass} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </label>
        {sent && <p role="status" className="text-sm text-muted">{t("forgotSent")}</p>}
        <button type="submit" disabled={busy} className="min-h-12 w-full rounded-full bg-accent font-semibold text-accent-ink">
          {t("forgotSend")}
        </button>
        <Link to="/login" className="block text-sm text-muted">{t("backToSignIn")}</Link>
      </form>
    </main>
  );
}
