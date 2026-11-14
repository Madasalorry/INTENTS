import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { adminGetProfile, adminListUsers } from "@/lib/intents.functions";
import { getActAs, setActAs } from "@/lib/auth/client";
import { t } from "@/lib/copy";

export const Route = createFileRoute("/admin/god")({ component: God });

/**
 * Owner "act as" testing admin (god-mode; CLAUDE.md). Owner-only and DEMO_MODE-only — the server
 * (`requireGodMode`) enforces both, this screen only renders the picker. Choosing someone stores an
 * "act as" id (client) and reloads the app as them; everything the owner then does runs through the
 * normal server functions, so all rules and constraints still hold. No writes happen here.
 */
type AdminUser = Awaited<ReturnType<typeof adminListUsers>>[number];
type ProfileResult = Awaited<ReturnType<typeof adminGetProfile>>;

function God() {
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [actingAs, setActingAs] = useState<string | null>(null);
  const [profile, setProfile] = useState<Extract<ProfileResult, { ok: true }> | null>(null);
  const sheet = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    setActingAs(getActAs());
    adminListUsers()
      .then(setUsers)
      .catch((err) => setError((err as Error)?.message === "Unauthorized" ? "Unauthorized" : "Forbidden"));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !users) return users ?? [];
    return users.filter((u) => u.displayName.toLowerCase().includes(q) || u.userId.toLowerCase().includes(q));
  }, [users, query]);

  function act(userId: string) {
    setActAs(userId);
    window.location.assign("/");
  }
  function stop() {
    setActAs(null);
    window.location.assign("/");
  }
  async function inspect(userId: string) {
    const result = await adminGetProfile({ data: { userId } });
    if (result.ok) {
      setProfile(result);
      sheet.current?.showModal();
    }
  }

  if (error === "Unauthorized" && typeof window !== "undefined") window.location.assign("/login");
  if (error) return <main className="mx-auto max-w-2xl px-4 py-16 text-muted">{t("godForbidden")}</main>;
  if (!users) return <main className="mx-auto max-w-2xl px-4 py-16 text-muted">{t("godLoading")}</main>;

  const actingName = actingAs ? users.find((u) => u.userId === actingAs)?.displayName ?? actingAs : null;

  return (
    <main className="mx-auto max-w-3xl px-4 pb-24 pt-6">
      <p className="font-display text-xs tracking-[0.18em] text-muted">{t("appName")}</p>
      <h1 className="font-display mt-2 text-3xl">{t("godTitle")}</h1>
      <p className="mt-2 text-sm text-muted">{t("godIntro")}</p>

      {actingName && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent bg-surface px-4 py-3 text-sm">
          <span>{t("godViewing", { name: actingName })}</span>
          <button type="button" onClick={stop} className="min-h-11 rounded-full border border-line px-4 font-semibold">
            {t("godStop")}
          </button>
        </div>
      )}

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t("godSearch")}
        className="mt-4 min-h-11 w-full rounded-xl border border-line bg-surface px-3"
      />

      <div className="mt-4 overflow-x-auto rounded-2xl border border-line">
        <table className="w-full min-w-max text-sm">
          <thead>
            <tr className="text-left text-xs text-muted">
              <th className="px-3 py-2 font-normal">{t("godColName")}</th>
              <th className="px-3 py-2 font-normal">{t("godColIntent")}</th>
              <th className="px-3 py-2 font-normal">{t("godColCity")}</th>
              <th className="px-3 py-2 font-normal">{t("godColBalance")}</th>
              <th className="px-3 py-2 font-normal" />
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-muted">
                  {t("godNone")}
                </td>
              </tr>
            )}
            {filtered.map((u) => (
              <tr key={u.userId} className="border-t border-line">
                <th scope="row" className="px-3 py-2 text-left font-normal">
                  <span className="block">{u.displayName}</span>
                  <span className="block text-[11px] text-muted">{u.userId}</span>
                </th>
                <td className="px-3 py-2">{u.intent ?? "—"}</td>
                <td className="px-3 py-2">{u.city ?? "—"}</td>
                <td className="px-3 py-2 tabular-nums">{u.balance}</td>
                <td className="px-3 py-2">
                  <div className="flex gap-2">
                    <button type="button" onClick={() => inspect(u.userId)} className="min-h-9 rounded-full border border-line px-3">
                      {t("godInspect")}
                    </button>
                    <button type="button" onClick={() => act(u.userId)} className="min-h-9 rounded-full bg-accent px-3 font-semibold text-accent-ink">
                      {t("godActAs")}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dialog ref={sheet} className="m-0 mt-auto max-h-[92vh] w-full max-w-none rounded-t-3xl border border-line bg-bg p-5 text-ink backdrop:bg-black/40 sm:m-auto sm:max-w-md sm:rounded-3xl">
        {profile && (
          <div className="space-y-3">
            <h2 className="font-display text-2xl">{profile.profile.display_name}</h2>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <Stat label={t("godProfileBalance")} value={profile.account ? String(profile.account.balance) : "—"} />
              <Stat label={t("godProfileDailySpend")} value={profile.account ? String(profile.account.daily_spend) : "—"} />
              <Stat label={t("godProfilePending")} value={String(profile.pendingInbox)} />
              <Stat label={t("godProfileMatches")} value={String(profile.matches)} />
            </dl>
            <pre className="max-h-64 overflow-auto rounded-xl border border-line bg-surface p-3 text-[11px] leading-snug">
              {JSON.stringify(profile.profile, null, 2)}
            </pre>
            <div className="flex justify-end">
              <button type="button" onClick={() => sheet.current?.close()} className="min-h-11 rounded-full border border-line px-4">
                {t("godClose")}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line px-3 py-2">
      <p className="text-xs text-muted">{label}</p>
      <p className="font-display mt-1 text-xl tabular-nums">{value}</p>
    </div>
  );
}
