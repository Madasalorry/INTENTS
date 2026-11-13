import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { authClient } from "@/lib/auth/client";
import { t } from "@/lib/copy";

export const Route = createFileRoute("/reset-password")({
  component: ResetPassword,
  validateSearch: (search: Record<string, unknown>) => ({
    token: typeof search.token === "string" ? search.token : "",
    error: typeof search.error === "string" ? search.error : "",
  }),
});

const inputClass = "min-h-11 w-full rounded-[var(--radius-md,1rem)] border border-line bg-bg px-4 py-3";

function ResetPassword() {
  const { token, error: linkError } = Route.useSearch();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const invalid = !token || Boolean(linkError);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const result = await authClient.resetPassword({ newPassword: password, token });
    setBusy(false);
    if (result.error) setError(t("resetInvalid"));
    else setDone(true);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <h1 className="font-display text-3xl leading-tight">{t("resetTitle")}</h1>
      {invalid ? (
        <p role="alert" className="mt-4 text-sm text-accent">{t("resetInvalid")}</p>
      ) : done ? (
        <p role="status" className="mt-4 text-sm text-muted">{t("resetDone")}</p>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-3 rounded-[var(--radius-lg,1.5rem)] border border-line bg-surface p-4">
          <label className="block text-sm">
            {t("resetNewPassword")}
            <input className={inputClass} type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          </label>
          {error && <p role="alert" className="text-sm text-accent">{error}</p>}
          <button type="submit" disabled={busy} className="min-h-12 w-full rounded-full bg-accent font-semibold text-accent-ink">
            {t("resetSave")}
          </button>
        </form>
      )}
      <Link to="/login" className="mt-6 block text-sm text-muted">{t("backToSignIn")}</Link>
    </main>
  );
}
