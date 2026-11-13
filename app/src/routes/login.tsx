import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { GROK_PROVIDERS, authClient, authEnabled, signIn } from "@/lib/auth/client";
import { getSignInOptions } from "@/lib/auth/sign-in-options.functions";
import { t } from "@/lib/copy";

export const Route = createFileRoute("/login")({
  component: Login,
  loader: () => (authEnabled ? getSignInOptions() : { grok: false }),
});

const inputClass = "min-h-11 w-full rounded-[var(--radius-md,1rem)] border border-line bg-bg px-4 py-3";

function Login() {
  const { grok } = Route.useLoaderData();
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <p className="font-display text-sm tracking-[0.18em] text-muted">{t("appName")}</p>
      <h1 className="font-display mt-3 text-4xl leading-tight">{t("loginTitle")}</h1>
      <p className="mt-4 text-muted">
        {t("loginBody")}
      </p>
      {/* Sign-in redesign, Variation B (owner 2026-11-10): the controls in one compact card. */}
      <div className="mt-6 space-y-3 rounded-[var(--radius-lg,1.5rem)] border border-line bg-surface p-4">
        {authEnabled ? (
          <>
            <EmailForm />
            {grok &&
              GROK_PROVIDERS.map((provider) => (
                <button
                  key={provider.providerId}
                  type="button"
                  onClick={() => signIn(provider.providerId, { callbackURL: "/" })}
                  className="min-h-11 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-left font-semibold"
                >
                  {t("loginContinueWith", { provider: provider.label })}
                </button>
              ))}
          </>
        ) : (
          <p className="text-sm text-muted">{t("loginDisabled")}</p>
        )}
      </div>
    </main>
  );
}

function EmailForm() {
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    const result = creating
      ? await authClient.signUp.email({ email, password, name: name || email })
      : await authClient.signIn.email({ email, password });
    setBusy(false);
    if (result.error) {
      const code = (result.error as { code?: string }).code;
      if (code === "EMAIL_NOT_VERIFIED") setNotice(t("loginNotVerified"));
      else setError(result.error.status === 403 ? t("loginNotAllowed") : t("loginFailed"));
      return;
    }
    // With verification on, sign-up returns no session: ask for the email link.
    if (creating && !(result.data as { token?: string | null } | null)?.token) {
      setNotice(t("loginCheckEmail"));
      setCreating(false);
      return;
    }
    window.location.assign("/");
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      {creating && (
        <label className="block text-sm">
          {t("loginName")}
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </label>
      )}
      <label className="block text-sm">
        {t("loginEmail")}
        <input className={inputClass} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      </label>
      <label className="block text-sm">
        {t("loginPassword")}
        <input
          className={inputClass}
          type="password"
          required
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={creating ? "new-password" : "current-password"}
        />
      </label>
      {error && <p role="alert" className="text-sm text-accent">{error}</p>}
      {notice && <p role="status" className="text-sm text-muted">{notice}</p>}
      <button type="submit" disabled={busy} className="min-h-12 w-full rounded-full bg-accent font-semibold text-accent-ink">
        {creating ? t("loginCreate") : t("loginSignIn")}
      </button>
      {!creating && (
        <Link to="/forgot-password" className="block text-sm text-muted">{t("loginForgot")}</Link>
      )}
      <button type="button" className="text-sm text-muted" onClick={() => { setCreating(!creating); setError(""); }}>
        {creating ? t("loginSwitchToSignIn") : t("loginSwitchToCreate")}
      </button>
    </form>
  );
}
