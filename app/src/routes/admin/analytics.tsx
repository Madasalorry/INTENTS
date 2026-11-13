import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { getDashboard } from "@/lib/dashboard.functions";
import { COPY, t, type CopyKey } from "@/lib/copy";
import { INTENT_LABELS } from "@/lib/intents-profile";
import {
  defaultFilters,
  filtersToParams,
  parseFilters,
  type CandidateFilters,
  type Dashboard,
  type DashboardFilters,
  type Metric,
  type Section,
  type Table,
} from "@/lib/intents-metrics";

export const Route = createFileRoute("/admin/analytics")({ component: Analytics });

/** Wording for a copy key; stored data values (a profile id, a band) are shown as they are. */
const label = (key: string, vars?: Record<string, number>) => (key in COPY.standard ? t(key as CopyKey, vars) : key);

function formatValue(m: Metric) {
  if (m.value === null) return "—";
  if (m.unit === "text") return String(m.value).replace("T", " ").slice(0, 16);
  if (m.unit === "percent") return `${m.value}%`;
  if (m.unit === "minutes") return `${m.value} min`;
  if (m.unit === "seconds") return `${m.value} s`;
  return String(m.value);
}

function statusText(m: Metric) {
  if (m.kind === "observed") return "";
  if (m.status === "hidden") return t("dashNeeds10");
  if (m.status === "very_small") return t("dashStatusVerySmall");
  if (m.status === "indicative") return t("dashStatusIndicative");
  return "";
}

/** The numbers a calculated figure is made of, so it can be checked by eye. */
function madeOf(m: Metric) {
  if (m.kind !== "calculated") return "";
  if (m.denominator !== undefined && m.numerator !== undefined) {
    return t("dashOf", { n: m.numerator, d: m.denominator });
  }
  return m.n !== undefined ? t("dashObservations", { n: m.n }) : "";
}

function Analytics() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState(() => (typeof window === "undefined" ? "" : window.location.search));
  const sheet = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    setData(null);
    setError("");
    getDashboard({ data: Object.fromEntries(new URLSearchParams(search)) })
      .then(setData)
      .catch((err) => setError((err as Error)?.message === "Unauthorized" ? "Unauthorized" : "Forbidden"));
  }, [search]);

  function go(next: DashboardFilters) {
    const params = filtersToParams(next).toString();
    const url = `${window.location.pathname}${params ? `?${params}` : ""}`;
    window.history.replaceState(null, "", url);
    setSearch(params ? `?${params}` : "");
    sheet.current?.close();
  }

  if (error === "Unauthorized" && typeof window !== "undefined") window.location.assign("/login");
  if (error)
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <p className="rounded-[var(--radius-md,1rem)] bg-surface px-4 py-3 type-sm text-muted">{t("dashForbidden")}</p>
      </main>
    );
  if (!data)
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <p className="rounded-[var(--radius-md,1rem)] bg-surface px-4 py-3 type-sm text-muted">{t("dashLoading")}</p>
      </main>
    );

  const f = data.filters;
  const active = activeCount(f);
  const params = new URLSearchParams(search);
  const csvQuery = params.toString() ? `?${params.toString()}` : "";
  const withAlias = new URLSearchParams(params);
  withAlias.set("alias", "1");
  const aliasQuery = `?${withAlias.toString()}`;

  return (
    <main className="mx-auto max-w-3xl px-4 pb-24 pt-6">
      <p className="font-display type-xs tracking-[0.18em] text-muted">{t("appName")}</p>
      <h1 className="font-display mt-2 type-3xl">{t("dashTitle")}</h1>
      <p className="mt-2 type-sm text-muted">{t("dashIntro")}</p>

      <div className="mt-4 rounded-[var(--radius-lg,1.5rem)] border border-line bg-surface px-4 py-3 type-sm">
        <p>
          <span className="text-muted">{t("dashWindow")}: </span>
          {f.from} → {f.to}
        </p>
        {data.newestEventAt && (
          <p>
            <span className="text-muted">{t("dashNewest")}: </span>
            {data.newestEventAt.slice(0, 16).replace("T", " ")}
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => sheet.current?.showModal()} className="min-h-11 rounded-[var(--radius-full,9999px)] border border-line px-4 font-semibold">
            {t("dashFiltersActive", { n: active })}
          </button>
          <a href={`/admin/analytics.csv${csvQuery}`} className="inline-flex min-h-11 items-center rounded-[var(--radius-full,9999px)] border border-line px-4 type-sm font-semibold">
            {t("dashCsv")}
          </a>
          <a href={`/admin/metrics.csv${csvQuery}`} className="inline-flex min-h-11 items-center rounded-[var(--radius-full,9999px)] border border-line px-4 type-sm font-semibold">
            {t("dashCsvMetrics")}
          </a>
          <a href={`/admin/analytics.csv${aliasQuery}`} className="inline-flex min-h-11 items-center rounded-[var(--radius-full,9999px)] border border-line px-4 type-sm font-semibold">
            {t("dashCsvAlias")}
          </a>
          <a href={`/admin/metrics.csv${aliasQuery}`} className="inline-flex min-h-11 items-center rounded-[var(--radius-full,9999px)] border border-line px-4 type-sm font-semibold">
            {t("dashCsvMetricsAlias")}
          </a>
        </div>
        <p className="mt-2 type-xs text-muted">{t("dashExportNote")}</p>
      </div>

      <details className="mt-3 rounded-[var(--radius-lg,1.5rem)] border border-line px-4 py-3 type-sm">
        <summary className="min-h-11 cursor-pointer font-semibold leading-[2.75rem]">{t("dashReadingTitle")}</summary>
        <p className="text-muted">{t("dashReadingBody")}</p>
        <p className="mt-2 text-muted">{t("dashReadingLegend")}</p>
      </details>

      {data.truncated && <p className="mt-3 rounded-[var(--radius-lg,1.5rem)] border border-line px-4 py-3 type-sm">{t("dashWarnTruncated")}</p>}

      <div className="mt-6 space-y-4">
        {data.sections.map((section) => (
          <SectionCard key={section.id} section={section} open={section.id === "0" || section.id === "1"} />
        ))}
      </div>

      <FilterSheet sheet={sheet} data={data} onApply={go} />
    </main>
  );
}

function activeCount(f: DashboardFilters) {
  const d = defaultFilters();
  let n = 0;
  if (f.from !== d.from || f.to !== d.to) n += 1;
  if (f.testers?.length) n += 1;
  if (f.includeTestData) n += 1;
  if (f.viewerIntent) n += 1;
  if (f.level) n += 1;
  if (f.version) n += 1;
  if (f.hours !== d.hours) n += 1;
  n += Object.values(f.candidate).filter((v) => v !== undefined).length;
  return n;
}

function SectionCard({ section, open }: { section: Section; open: boolean }) {
  return (
    <details open={open} className="rounded-[var(--radius-lg,1.5rem)] border border-line bg-surface">
      <summary className="min-h-11 cursor-pointer px-4 py-3 font-display text-xl">{t(`dashSec${section.id}Title` as CopyKey)}</summary>
      <div className="space-y-4 px-4 pb-4">
        <p className="type-sm">{label(section.question)}</p>
        {section.metrics.length > 0 && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {section.metrics.map((m) => (
              <Tile key={m.id} m={m} />
            ))}
          </div>
        )}
        {section.tables.map((table) => (
          <DataTable key={table.id} table={table} />
        ))}
        <p className="type-xs text-muted">
          <b>{t("dashHow")}.</b> {label(section.how)}
        </p>
        <p className="type-xs text-muted">
          <b>{t("dashCannot")}.</b> {label(section.cannotShow)}
        </p>
      </div>
    </details>
  );
}

function Tile({ m }: { m: Metric }) {
  const calc = m.kind === "calculated";
  const note = [statusText(m), madeOf(m)].filter(Boolean).join(" · ");
  return (
    <div className={`rounded-[var(--radius-md,1rem)] border px-3 py-2 ${calc ? "border-dashed border-line" : "border-line"}`}>
      <p className="type-xs text-muted">{label(m.label, m.vars)}</p>
      <p className={`font-display mt-1 type-2xl tabular-nums ${calc ? "italic" : ""}`}>{formatValue(m)}</p>
      <p className="mt-1 text-[11px] leading-snug text-muted">
        {calc ? t("dashKindCalculated") : t("dashKindObserved")}
        {note ? ` · ${note}` : ""}
        {m.testers > 0 ? ` · ${t("dashTestersN", { n: m.testers })}` : ""}
        {m.anecdotal && m.status !== "hidden" ? ` · ${t("dashAnecdotal")}` : ""}
      </p>
      {m.equation && <p className="mt-1 text-[11px] leading-snug text-muted">{label(m.equation)}</p>}
    </div>
  );
}

function DataTable({ table }: { table: Table }) {
  if (table.rows.length === 0) return null;
  return (
    <figure>
      <figcaption className="type-sm font-semibold">{label(table.title)}</figcaption>
      <div className="mt-2 overflow-x-auto rounded-[var(--radius-md,1rem)] border border-line">
        <table className="w-full min-w-max type-sm">
          <thead>
            <tr className="text-left type-xs text-muted">
              <th className="px-3 py-2 font-normal" />
              {table.columns.map((c) => (
                <th key={c} className="px-3 py-2 font-normal">{label(c)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={row.label} className="border-t border-line">
                <th scope="row" className="px-3 py-2 text-left font-normal">{label(row.label)}</th>
                {row.cells.map((cell, i) => (
                  <td key={i} className={`px-3 py-2 tabular-nums ${cell.kind === "calculated" ? "italic" : ""}`}>
                    {formatValue(cell)}
                    {cell.kind === "calculated" && (
                      <span className="block text-[11px] not-italic text-muted">
                        {[statusText(cell), madeOf(cell)].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

const selectClass = "min-h-11 w-full rounded-[var(--radius-md,1rem)] border border-line bg-surface px-3";
const BAND_OPTIONS = {
  age: ["18-24", "25-29", "30-34", "35-44", "45+"],
  dist: ["<5", "5-15", "15-30", "30-60", "60+"],
  gender: ["man", "woman", "non_binary", "prefer_not"],
  rel: ["same", "one_step", "two_steps", "not_sure", "far"],
  compat: ["high", "mid", "low"],
} as const;

function FilterSheet({
  sheet,
  data,
  onApply,
}: {
  sheet: React.RefObject<HTMLDialogElement | null>;
  data: Dashboard;
  onApply: (f: DashboardFilters) => void;
}) {
  const [f, setF] = useState<DashboardFilters>(data.filters);
  useEffect(() => setF(data.filters), [data.filters]);
  const set = (patch: Partial<DashboardFilters>) => setF((cur) => ({ ...cur, ...patch }));
  const setCandidate = (patch: Partial<CandidateFilters>) => setF((cur) => ({ ...cur, candidate: { ...cur.candidate, ...patch } }));
  const day = (iso: string) => iso.slice(0, 10);
  const lastSeed = data.seeds.at(-1);
  const lastReset = data.resets.at(-1);
  const shortcut = (from: string | undefined) => from && set({ from: day(from), to: defaultFilters().to });
  const pick = (name: keyof typeof BAND_OPTIONS, value: string | undefined, apply: (v: string | undefined) => void) => (
    <select className={selectClass} value={value ?? ""} onChange={(e) => apply(e.target.value || undefined)}>
      <option value="">{t("dashFilterAny")}</option>
      {BAND_OPTIONS[name].map((o) => (
        <option key={o} value={o}>{o}</option>
      ))}
    </select>
  );
  const field = (text: string, control: React.ReactNode) => (
    <label className="block type-sm">
      <span className="text-muted">{text}</span>
      <div className="mt-1">{control}</div>
    </label>
  );

  return (
    <dialog ref={sheet} className="m-0 mt-auto max-h-[92vh] w-full max-w-none overflow-y-auto rounded-t-[var(--radius-lg,1.5rem)] border border-line bg-bg p-0 text-ink backdrop:bg-black/40 sm:m-auto sm:max-w-lg sm:rounded-[var(--radius-lg,1.5rem)]">
      <form
        className="space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          onApply(f);
        }}
      >
        <div className="flex gap-2">
          <button type="button" className="min-h-11 rounded-[var(--radius-full,9999px)] border border-line px-3 type-sm" onClick={() => set({ ...defaultFilters(), testers: f.testers })}>{t("dashShortcut14")}</button>
          {lastSeed && <button type="button" className="min-h-11 rounded-[var(--radius-full,9999px)] border border-line px-3 type-sm" onClick={() => shortcut(lastSeed.at)}>{t("dashShortcutSeed")}</button>}
          {lastReset && <button type="button" className="min-h-11 rounded-[var(--radius-full,9999px)] border border-line px-3 type-sm" onClick={() => shortcut(lastReset)}>{t("dashShortcutReset")}</button>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          {field(t("dashFilterFrom"), <input type="date" className={selectClass} value={f.from} onChange={(e) => e.target.value && set({ from: e.target.value })} />)}
          {field(t("dashFilterTo"), <input type="date" className={selectClass} value={f.to} onChange={(e) => e.target.value && set({ to: e.target.value })} />)}
        </div>
        <fieldset>
          <legend className="type-sm text-muted">{t("dashFilterTesters")}</legend>
          <div className="mt-1 max-h-40 overflow-y-auto rounded-[var(--radius-md,1rem)] border border-line">
            <label className="flex min-h-11 items-center gap-3 px-3 type-sm">
              <input type="checkbox" checked={!f.testers} onChange={() => set({ testers: null })} />
              {t("dashFilterAllTesters")}
            </label>
            {data.testers.map((tester) => (
              <label key={tester.id} className="flex min-h-11 items-center gap-3 px-3 type-sm">
                <input
                  type="checkbox"
                  checked={Boolean(f.testers?.includes(tester.id))}
                  onChange={(e) => {
                    const current = new Set(f.testers ?? []);
                    if (e.target.checked) current.add(tester.id);
                    else current.delete(tester.id);
                    set({ testers: current.size ? [...current] : null });
                  }}
                />
                {t("dashTesterLine", { alias: tester.alias, name: tester.name })}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex min-h-11 items-center gap-3 type-sm">
          <input type="checkbox" checked={!f.includeTestData} onChange={(e) => set({ includeTestData: !e.target.checked })} />
          {t("dashFilterTestData")}
        </label>
        <div className="grid grid-cols-2 gap-3">
          {field(
            t("dashFilterIntent"),
            <select className={selectClass} value={f.viewerIntent ?? ""} onChange={(e) => set({ viewerIntent: e.target.value || null })}>
              <option value="">{t("dashFilterAny")}</option>
              {Object.entries(INTENT_LABELS).map(([value, text]) => (
                <option key={value} value={value}>{text}</option>
              ))}
            </select>,
          )}
          {field(
            t("dashFilterLevel"),
            <select className={selectClass} value={f.level ?? ""} onChange={(e) => set({ level: (e.target.value || null) as DashboardFilters["level"] })}>
              <option value="">{t("dashFilterAny")}</option>
              {(["standard", "high", "strong"] as const).map((w) => (
                <option key={w} value={w}>{t(`dashLevel_${w}` as CopyKey)}</option>
              ))}
            </select>,
          )}
          {field(t("dashFilterAge"), pick("age", f.candidate.ageBand, (v) => setCandidate({ ageBand: v })))}
          {field(t("dashFilterDistance"), pick("dist", f.candidate.distanceBand, (v) => setCandidate({ distanceBand: v })))}
          {field(t("dashFilterGender"), pick("gender", f.candidate.gender, (v) => setCandidate({ gender: v })))}
          {field(
            t("dashFilterBio"),
            <select className={selectClass} value={f.candidate.hasBio === undefined ? "" : f.candidate.hasBio ? "1" : "0"} onChange={(e) => setCandidate({ hasBio: e.target.value === "" ? undefined : e.target.value === "1" })}>
              <option value="">{t("dashFilterAny")}</option>
              <option value="1">{t("dashYes")}</option>
              <option value="0">{t("dashNo")}</option>
            </select>,
          )}
          {field(t("dashFilterRelation"), pick("rel", f.candidate.relation, (v) => setCandidate({ relation: v })))}
          {field(t("dashFilterCompat"), pick("compat", f.candidate.compatBand, (v) => setCandidate({ compatBand: v })))}
          {field(
            t("dashFilterList"),
            <select className={selectClass} value={f.candidate.list ?? ""} onChange={(e) => setCandidate({ list: (e.target.value || undefined) as CandidateFilters["list"] })}>
              <option value="">{t("dashFilterAny")}</option>
              <option value="discover">{t("dashListDiscover")}</option>
              <option value="inbox">{t("dashListInbox")}</option>
            </select>,
          )}
          {field(
            t("dashFilterHours"),
            <input type="number" min={1} max={168} className={selectClass} value={f.hours} onChange={(e) => set({ hours: Math.min(168, Math.max(1, Number(e.target.value) || 1)) })} />,
          )}
          {field(
            t("dashFilterVersion"),
            <select className={selectClass} value={f.version ?? ""} onChange={(e) => set({ version: e.target.value || null })}>
              <option value="">{t("dashFilterAny")}</option>
              {data.seeds.map((s) => (
                <option key={s.at} value={s.version}>{`${s.at.slice(0, 10)} · ${s.version}`}</option>
              ))}
            </select>,
          )}
        </div>
        <div className="sticky bottom-0 -mx-5 flex gap-2 border-t border-line bg-bg px-5 py-3">
          <button type="submit" className="min-h-12 flex-1 rounded-[var(--radius-full,9999px)] bg-accent font-semibold text-accent-ink">{t("dashFilterApply")}</button>
          <button type="button" className="min-h-12 rounded-[var(--radius-full,9999px)] border border-line px-4" onClick={() => onApply(parseFilters({}))}>{t("dashFilterReset")}</button>
          <button type="button" className="min-h-12 rounded-[var(--radius-full,9999px)] border border-line px-4" onClick={() => sheet.current?.close()}>{t("dashFilterClose")}</button>
        </div>
      </form>
    </dialog>
  );
}
