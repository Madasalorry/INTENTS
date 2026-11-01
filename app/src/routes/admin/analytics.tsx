import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getDashboard } from "@/lib/dashboard.functions";
import { t, type CopyKey } from "@/lib/copy";
import type { Dashboard } from "@/lib/intents-dashboard";

export const Route = createFileRoute("/admin/analytics")({ component: Analytics });

function Analytics() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getDashboard()
      .then(setData)
      .catch((err) => setError((err as Error)?.message === "Unauthorized" ? "Unauthorized" : "Forbidden"));
  }, []);

  if (error === "Unauthorized" && typeof window !== "undefined") window.location.assign("/login");
  if (error) return <main className="mx-auto max-w-2xl px-5 py-16 text-muted">{t("dashForbidden")}</main>;
  if (!data) return <main className="mx-auto max-w-2xl px-5 py-16 text-muted">{t("dashLoading")}</main>;

  const reasons: [CopyKey, number][] = [
    ["dashReasonPhoto", data.discovery.filtered_out.photo],
    ["dashReasonAge", data.discovery.filtered_out.age],
    ["dashReasonDistance", data.discovery.filtered_out.distance],
    ["dashReasonIntent", data.discovery.filtered_out.intent],
    ["dashReasonGender", data.discovery.filtered_out.gender],
    ["dashReasonOther", data.discovery.filtered_out.other],
  ];
  const levels: [string, number][] = [
    [t("levelStandard"), data.allocations.levels.standard],
    [t("levelHigh"), data.allocations.levels.high],
    [t("levelStrong"), data.allocations.levels.strong],
  ];

  return (
    <main className="mx-auto max-w-2xl px-5 pb-16 pt-8">
      <p className="font-display text-xs tracking-[0.18em] text-muted">{t("appName")}</p>
      <h1 className="font-display mt-2 text-3xl">{t("dashTitle")}</h1>
      <p className="mt-2 text-sm text-muted">{t("dashIntro")}</p>
      <a href="/admin/analytics.csv" className="mt-4 inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-semibold">
        {t("dashCsv")}
      </a>

      <Section title={t("dashProfiles")}>
        <Tile label={t("dashTotalProfiles")} value={data.profiles.total_available} />
        <Tile label={t("dashViews")} value={data.profiles.views} />
        <Tile label={t("dashUniqueViewed")} value={data.profiles.unique_viewed} />
        <Tile label={t("dashConversion")} value={t("dashPercent", { n: data.profiles.view_to_allocation_pct })} />
      </Section>

      <Section title={t("dashAllocations")}>
        <Tile label={t("dashAllocTotal")} value={data.allocations.total} />
        <Tile label={t("dashSheetsOpened")} value={data.allocations.sheets_opened} />
        <Tile label={t("dashCancelled")} value={data.allocations.cancelled} />
      </Section>
      <Bars title={t("dashLevelsTitle")} rows={levels} />

      <Section title={t("dashAllowance")}>
        <Tile label={t("dashSpent")} value={data.allowance.tokens_spent} />
        <Tile label={t("dashRefunded")} value={data.allowance.tokens_refunded} />
        <Tile label={t("dashAvgPerDay")} value={data.allowance.avg_spent_per_active_day} />
        <Tile label={t("dashCapHits")} value={data.allowance.daily_cap_hits} />
        <Tile label={t("dashExpired")} value={data.allowance.expired} />
      </Section>

      <Section title={t("dashMatches")}>
        <Tile label={t("dashMatchCreated")} value={data.matches.created} />
        <Tile label={t("dashReciprocated")} value={data.matches.reciprocated} />
        <Tile label={t("dashDismissed")} value={data.matches.dismissed} />
        <Tile label={t("dashUnmatched")} value={data.matches.unmatched} />
        <Tile label={t("dashConversations")} value={data.matches.conversations} />
        <Tile label={t("dashSafety")} value={data.matches.blocked_or_reported} />
      </Section>

      <Section title={t("dashDiscovery")}>
        <Tile label={t("dashListsShown")} value={data.discovery.lists_displayed} />
        <Tile label={t("dashCriteriaChanges")} value={data.discovery.criteria_changes} />
      </Section>
      <Bars title={t("dashFilteredTitle")} rows={reasons.map(([key, n]) => [t(key), n])} />

      <Section title={t("dashAccess")}>
        <Tile label={t("dashSignIns")} value={data.access.sign_ins} />
        <Tile label={t("dashSignInsFailed")} value={data.access.sign_ins_failed} />
        <Tile label={t("dashSessions")} value={data.access.sessions} />
        <Tile label={t("dashAvgSession")} value={data.access.avg_session_minutes} />
        <Tile label={t("dashSyntheticLeftOut")} value={data.quality.synthetic_left_out} />
      </Section>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="font-display text-xl">{title}</h2>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">{children}</div>
    </section>
  );
}

function Tile({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-4 py-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="font-display mt-1 text-2xl tabular-nums">{value}</p>
    </div>
  );
}

// One series, one colour: bar length is the only encoding, with the value
// printed beside it (no legend needed). Hover shows the label and value.
function Bars({ title, rows }: { title: string; rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map(([, n]) => n));
  return (
    <figure className="mt-4">
      <figcaption className="text-sm text-muted">{title}</figcaption>
      <table className="mt-2 w-full text-sm">
        <tbody>
          {rows.map(([label, n]) => (
            <tr key={label} title={t("dashBarTitle", { label, n })} className="hover:bg-surface">
              <th scope="row" className="w-40 py-1 pr-3 text-left font-normal">{label}</th>
              <td className="py-1">
                <span className="flex items-center gap-2">
                  <span aria-hidden className="h-3 flex-1">
                    <span
                      className="block h-3 rounded-r bg-ink"
                      style={{ width: `${(n / max) * 100}%`, minWidth: n > 0 ? 4 : 0 }}
                    />
                  </span>
                  <span className="w-10 text-right tabular-nums text-muted">{n}</span>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
