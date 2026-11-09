/**
 * Owner dashboard figures (docs/demo/DASHBOARD_SPEC.md). Pure: events in, figures out.
 *
 * Everything is computed from the append-only event log and the context snapshots on it, never from
 * live profile rows, so regenerating the demo profiles cannot change an earlier figure. Interest
 * outcomes come from events for the same reason (a forced reset deletes the interest rows).
 *
 * Every metric says what it is: OBSERVED (a count) or CALCULATED (a rate, share or median, with the
 * numbers it is made of). A percentage is shown only from 10 observations; samples are labelled; the
 * number of testers behind a figure is carried with it. Nothing here judges, ranks or recommends.
 * Compatibility appears only as the three bands recorded on events, never as a score.
 */

import { accountTypeOf, splitSynthetic, subjectOfRow } from "./intents-events.ts";
import type { IntegrityProblem } from "./intents-integrity.ts";
import { profileVersion } from "./intents-context.ts";
import { aliasLabel } from "./intents-alias.ts";
import { INTENTS } from "./intents-profile.ts";
import { DEFAULT_SIGNUP_HOURS, MAX_SIGNUP_HOURS } from "./intents-signups.ts";

const MIN = 60_000;
const DAY = 86_400_000;
const SESSION_IDLE_MS = 30 * MIN;

// ---------------------------------------------------------------- types

export type MetricEvent = {
  id?: string;
  name: string;
  user_id: string | null;
  subject_id?: string | null;
  seq?: number | string | null;
  session_id?: string | null;
  account_type?: string | null;
  created_at: string | Date;
  props?: Record<string, unknown> | null;
};

export type SampleStatus = "ok" | "indicative" | "very_small" | "hidden";
export type Unit = "count" | "percent" | "minutes" | "seconds" | "tokens" | "text";

export type Metric = {
  id: string;
  /** A copy key (`dash…`) or, for stored data values such as a profile id or a band, the value itself. */
  label: string;
  kind: "observed" | "calculated";
  unit: Unit;
  /** null when hidden for lack of data. */
  value: number | string | null;
  numerator?: number;
  denominator?: number;
  /** Values for {placeholders} in the label's wording. */
  vars?: Record<string, number>;
  /** Observations behind a median. */
  n?: number;
  testers: number;
  status: SampleStatus;
  anecdotal: boolean;
  /** Copy key for the equation/explanation shown under the card. */
  equation?: string;
};

export type Table = {
  id: string;
  title: string;
  columns: string[];
  rows: { label: string; cells: Metric[] }[];
};

export type Section = {
  id: string;
  question: string;
  how: string;
  cannotShow: string;
  metrics: Metric[];
  tables: Table[];
};

export type CandidateFilters = {
  ageBand?: string;
  distanceBand?: string;
  gender?: string;
  hasBio?: boolean;
  relation?: string;
  compatBand?: string;
  list?: "discover" | "inbox";
};

export type DashboardFilters = {
  from: string;
  to: string;
  testers: string[] | null;
  includeTestData: boolean;
  viewerIntent: string | null;
  level: "standard" | "high" | "strong" | null;
  candidate: CandidateFilters;
  version: string | null;
  /** How many hours back "new sign-ups" looks, counted from now (not from the date window). */
  hours: number;
};

export type Seed = { version: string; at: string };
export type TesterInfo = { id: string; name: string };
export type ProfileInfo = { id: string; name: string; updated_at: string | Date | null };

export type Dashboard = {
  generatedAt: string;
  filters: DashboardFilters;
  testers: { id: string; alias: string; name: string }[];
  seeds: Seed[];
  /** When the demo population was last reset, newest last (all time). */
  resets: string[];
  newestEventAt: string | null;
  truncated: boolean;
  sections: Section[];
};

// -------------------------------------------------------- filters in the URL

const BANDS = {
  age: ["18-24", "25-29", "30-34", "35-44", "45+"],
  distance: ["<5", "5-15", "15-30", "30-60", "60+"],
  relation: ["same", "one_step", "two_steps", "not_sure", "far"],
  compat: ["high", "mid", "low"],
  gender: ["man", "woman", "non_binary", "prefer_not"],
} as const;
const LEVELS = ["standard", "high", "strong"] as const;
const dateOnly = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

export function defaultFilters(now = new Date()): DashboardFilters {
  return {
    from: dateOnly(now.getTime() - 13 * DAY),
    to: dateOnly(now.getTime()),
    testers: null,
    includeTestData: true,
    viewerIntent: null,
    level: null,
    candidate: {},
    version: null,
    hours: DEFAULT_SIGNUP_HOURS,
  };
}

type ParamSource = URLSearchParams | Record<string, string | undefined | null>;
const read = (source: ParamSource, key: string): string | null =>
  source instanceof URLSearchParams ? source.get(key) : (source[key] ?? null);
const oneOf = <T extends string>(value: string | null, allowed: readonly T[]): T | undefined =>
  value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : undefined;

/** Reads filters from a query string. Anything invalid falls back to the default; nothing throws. */
export function parseFilters(source: ParamSource, now = new Date()): DashboardFilters {
  const f = defaultFilters(now);
  const from = read(source, "from");
  const to = read(source, "to");
  if (isDate(to)) f.to = to;
  if (isDate(from)) f.from = from;
  if (f.from > f.to) f.from = f.to;
  const minFrom = dateOnly(Date.parse(`${f.to}T00:00:00Z`) - 365 * DAY);
  if (f.from < minFrom) f.from = minFrom;

  const testers = read(source, "testers");
  if (testers) f.testers = testers.split(",").map((s) => s.trim()).filter((s) => /^[\x21-\x7e]{1,128}$/.test(s)).slice(0, 200);
  if (read(source, "test") === "0") f.includeTestData = false;
  f.viewerIntent = oneOf(read(source, "vintent"), INTENTS) ?? null;
  f.level = oneOf(read(source, "level"), LEVELS) ?? null;
  const hours = Number(read(source, "hours"));
  if (Number.isInteger(hours) && hours >= 1) f.hours = Math.min(MAX_SIGNUP_HOURS, hours);
  const version = read(source, "version");
  f.version = version && /^[0-9a-f]{6,64}$/.test(version) ? version : null;

  const c: CandidateFilters = {};
  const age = oneOf(read(source, "age"), BANDS.age);
  if (age) c.ageBand = age;
  const dist = oneOf(read(source, "dist"), BANDS.distance);
  if (dist) c.distanceBand = dist;
  const gender = oneOf(read(source, "gender"), BANDS.gender);
  if (gender) c.gender = gender;
  const bio = read(source, "bio");
  if (bio === "1" || bio === "0") c.hasBio = bio === "1";
  const rel = oneOf(read(source, "rel"), BANDS.relation);
  if (rel) c.relation = rel;
  const compat = oneOf(read(source, "compat"), BANDS.compat);
  if (compat) c.compatBand = compat;
  const list = oneOf(read(source, "list"), ["discover", "inbox"] as const);
  if (list) c.list = list;
  f.candidate = c;
  return f;
}

/** The query string for filters, leaving out anything at its default. */
export function filtersToParams(f: DashboardFilters, now = new Date()): URLSearchParams {
  const d = defaultFilters(now);
  const p = new URLSearchParams();
  if (f.from !== d.from) p.set("from", f.from);
  if (f.to !== d.to) p.set("to", f.to);
  if (f.testers?.length) p.set("testers", f.testers.join(","));
  if (!f.includeTestData) p.set("test", "0");
  if (f.viewerIntent) p.set("vintent", f.viewerIntent);
  if (f.level) p.set("level", f.level);
  if (f.version) p.set("version", f.version);
  if (f.hours !== d.hours) p.set("hours", String(f.hours));
  const c = f.candidate;
  if (c.ageBand) p.set("age", c.ageBand);
  if (c.distanceBand) p.set("dist", c.distanceBand);
  if (c.gender) p.set("gender", c.gender);
  if (c.hasBio !== undefined) p.set("bio", c.hasBio ? "1" : "0");
  if (c.relation) p.set("rel", c.relation);
  if (c.compatBand) p.set("compat", c.compatBand);
  if (c.list) p.set("list", c.list);
  return p;
}

// ------------------------------------------------------- sample-size rules

/** Fewer than this many observations: the count is shown, the percentage is not. */
export const MIN_PERCENT_N = 10;
/** Fewer testers than this: the figure is labelled anecdotal. */
export const MIN_TESTERS = 5;

export function sampleStatus(n: number): SampleStatus {
  if (n < MIN_PERCENT_N) return "hidden";
  if (n < 30) return "very_small";
  if (n < 100) return "indicative";
  return "ok";
}

const round1 = (x: number) => Math.round(x * 10) / 10;

export function observed(id: string, label: string, count: number, testers = 0, unit: Unit = "count"): Metric {
  return { id, label, kind: "observed", unit, value: count, testers, status: "ok", anecdotal: false };
}

export function ratio(id: string, label: string, numerator: number, denominator: number, testers: number): Metric {
  const status = sampleStatus(denominator);
  return {
    id,
    label,
    kind: "calculated",
    unit: "percent",
    value: status === "hidden" ? null : round1((numerator / denominator) * 100),
    numerator,
    denominator,
    testers,
    status,
    anecdotal: testers < MIN_TESTERS,
  };
}

function quantile(sorted: number[], q: number) {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function summary(id: string, label: string, values: number[], testers: number, unit: Unit, q = 0.5): Metric {
  const sorted = [...values].sort((a, b) => a - b);
  const status = sampleStatus(sorted.length);
  return {
    id,
    label,
    kind: "calculated",
    unit,
    value: status === "hidden" ? null : round1(quantile(sorted, q)),
    n: sorted.length,
    testers,
    status,
    anecdotal: testers < MIN_TESTERS,
  };
}

// -------------------------------------------------------------- normalising

type Props = Record<string, unknown>;
type Ev = {
  raw: MetricEvent;
  name: string;
  actor: string | null;
  ts: number;
  seq: number;
  props: Props;
  session: string | null;
  synthetic: boolean;
  version: string | null;
};

const str = (v: unknown) => (typeof v === "string" ? v : undefined);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : undefined);
const levelOfCost: Record<number, "standard" | "high" | "strong"> = { 1: "standard", 3: "high", 5: "strong" };

function normalize(events: MetricEvent[], seeds: Seed[]): Ev[] {
  const synthetic = new Set<MetricEvent>(splitSynthetic(events as (MetricEvent & { name: string })[]).synthetic);
  const ordered = [...seeds].sort((a, b) => a.at.localeCompare(b.at));
  const out = events.map((raw, index) => {
    const ts = new Date(raw.created_at).getTime();
    const seq = Number(raw.seq);
    let version: string | null = null;
    for (const seed of ordered) {
      if (new Date(seed.at).getTime() <= ts) version = seed.version;
      else break;
    }
    return {
      raw,
      name: raw.name,
      actor: subjectOfRow({ name: raw.name, user_id: raw.user_id, subject_id: raw.subject_id, props: raw.props ?? null }) ?? null,
      ts,
      seq: raw.seq !== null && raw.seq !== undefined && Number.isFinite(seq) ? seq : index,
      props: (raw.props ?? {}) as Props,
      session: raw.session_id ?? str(raw.props?.session_id) ?? null,
      synthetic: synthetic.has(raw),
      version,
    } as Ev;
  });
  return out.sort((a, b) => a.seq - b.seq || a.ts - b.ts);
}

// ---------------------------------------------------------------- context

type Ctx = {
  viewer_intent?: string;
  intent_relation?: string;
  candidate_age_band?: string;
  distance_band?: string;
  compat_band?: string;
  candidate_gender?: string;
  has_bio?: boolean;
  profile_version?: string;
};
const CTX_KEYS: (keyof Ctx)[] = ["viewer_intent", "intent_relation", "candidate_age_band", "distance_band", "compat_band", "candidate_gender", "has_bio", "profile_version"];

function ctxOf(props: Props): Ctx | null {
  if (props.intent_relation === undefined && props.compat_band === undefined) return null;
  const ctx: Record<string, unknown> = {};
  for (const key of CTX_KEYS) if (props[key] !== undefined) ctx[key] = props[key];
  return ctx as Ctx;
}

const lvl = (e: Ev): "standard" | "high" | "strong" | undefined => {
  const word = str(e.props.level);
  if (word === "standard" || word === "high" || word === "strong") return word;
  const cost = num(e.props.level);
  return cost !== undefined ? levelOfCost[cost] : undefined;
};

// ------------------------------------------------------------------ build

export type BuildInput = {
  events: MetricEvent[];
  seeds: Seed[];
  resets?: string[];
  /** When migration 0020 (session, account type, context) was applied. Earlier events lack those fields. */
  newFieldsSince?: string | null;
  /** Retention state (docs/demo/RETENTION.md): when the daily clean-up last ran, and who has not agreed to the current notice. */
  retention?: { lastPurgeAt: string | null; withoutAgreement: number | null };
  /** New sign-ups in the last `hours` hours (counted from now, ignoring the date window and tester filter). */
  recentSignups?: { hours: number; count: number };
  /** Distinct real accounts that have signed up over the whole beta (ignores filters). The tester count behind thresholds and labels. */
  betaSignups?: number;
  testers: TesterInfo[];
  profiles: ProfileInfo[];
  integrity: IntegrityProblem[] | null;
  filters: DashboardFilters;
  now?: Date;
  truncated?: boolean;
};

export function buildDashboard(input: BuildInput): Dashboard {
  const now = input.now ?? new Date();
  const f = input.filters;
  const evs = normalize(input.events, input.seeds);
  const fromMs = Date.parse(`${f.from}T00:00:00Z`);
  const toMs = Date.parse(`${f.to}T00:00:00Z`) + DAY;
  const testerSet = f.testers ? new Set(f.testers) : null;
  const aliases = input.testers.map((t, i) => ({ id: t.id, alias: `Tester ${i + 1}`, name: t.name }));
  const nameOf = new Map(input.profiles.map((p) => [p.id, p]));

  const inWindow = (e: Ev) => e.ts >= fromMs && e.ts < toMs;
  const basic = (e: Ev) =>
    inWindow(e) &&
    (f.includeTestData || !e.synthetic) &&
    (!testerSet || (e.actor !== null && testerSet.has(e.actor))) &&
    (!f.version || e.version === f.version);
  const scoped = evs.filter(basic);
  const testData = evs.filter((e) => inWindow(e) && e.synthetic);
  const named = (name: string) => scoped.filter((e) => e.name === name);

  const isRealActor = (e: Ev) => e.actor !== null && accountTypeOf(e.actor) === "real";
  const realUsers = (es: { actor: string | null }[]) => new Set(es.filter((e) => e.actor && accountTypeOf(e.actor) === "real").map((e) => e.actor as string));
  const usersIn = (es: { actor: string | null }[]) => new Set(es.map((e) => e.actor).filter((a): a is string => a !== null)).size;

  // Events dropped because an active filter needs context they do not have (older events).
  let noContext = 0;
  const wantsCtx =
    f.viewerIntent !== null ||
    f.candidate.ageBand !== undefined ||
    f.candidate.distanceBand !== undefined ||
    f.candidate.gender !== undefined ||
    f.candidate.hasBio !== undefined ||
    f.candidate.relation !== undefined ||
    f.candidate.compatBand !== undefined ||
    f.candidate.list !== undefined;
  const passes = (ctx: Ctx | null, list: string | undefined): boolean => {
    if (!wantsCtx) return true;
    const c = f.candidate;
    const checks: [unknown, unknown][] = [];
    if (f.viewerIntent !== null) checks.push([f.viewerIntent, ctx?.viewer_intent]);
    if (c.ageBand !== undefined) checks.push([c.ageBand, ctx?.candidate_age_band]);
    if (c.distanceBand !== undefined) checks.push([c.distanceBand, ctx?.distance_band]);
    if (c.gender !== undefined) checks.push([c.gender, ctx?.candidate_gender]);
    if (c.hasBio !== undefined) checks.push([c.hasBio, ctx?.has_bio]);
    if (c.relation !== undefined) checks.push([c.relation, ctx?.intent_relation]);
    if (c.compatBand !== undefined) checks.push([c.compatBand, ctx?.compat_band]);
    if (c.list !== undefined) checks.push([c.list, list]);
    if (checks.some(([, have]) => have === undefined)) {
      noContext += 1;
      return false;
    }
    return checks.every(([want, have]) => want === have);
  };
  const levelOk = (e: Ev) => !f.level || lvl(e) === f.level;

  // The list each profile was shown in, so a view or an exit can take that profile's context.
  type Listing = { ts: number; list: "discover" | "inbox"; viewer?: string; items: Map<string, Ctx> };
  const listings = new Map<string, Listing[]>();
  const addListing = (e: Ev, list: "discover" | "inbox", idKey: string) => {
    if (!e.actor || !Array.isArray(e.props.items)) return;
    const items = new Map<string, Ctx>();
    for (const item of e.props.items as Props[]) {
      const id = str(item[idKey]);
      if (id) items.set(id, ctxOf(item) ?? {});
    }
    const entry: Listing = { ts: e.ts, list, viewer: str(e.props.viewer_intent), items };
    listings.set(e.actor, [...(listings.get(e.actor) ?? []), entry]);
  };
  for (const e of evs) {
    if (e.name === "profiles_displayed") addListing(e, "discover", "id");
    if (e.name === "inbox_displayed") addListing(e, "inbox", "sender_id");
  }
  const joinCtx = (user: string | null, profile: string | undefined, ts: number): { ctx: Ctx; list: "discover" | "inbox" } | null => {
    if (!user || !profile) return null;
    const entries = listings.get(user) ?? [];
    for (let i = entries.length - 1; i >= 0; i--) {
      if (entries[i].ts > ts) continue;
      const hit = entries[i].items.get(profile);
      if (hit) return { ctx: { ...hit, viewer_intent: entries[i].viewer }, list: entries[i].list };
    }
    return null;
  };

  // ---------- records
  type Rec = { user: string | null; profile?: string; ctx: Ctx | null; list?: string; position?: number; e: Ev };
  const recOf = (e: Ev, profile: string | undefined): Rec => {
    const own = ctxOf(e.props);
    const joined = own ? null : joinCtx(e.actor, profile, e.ts);
    return { user: e.actor, profile, ctx: own ?? joined?.ctx ?? null, list: str(e.props.list) ?? joined?.list, position: num(e.props.position), e };
  };
  const keep = (r: Rec) => levelOk(r.e) && passes(r.ctx, r.list);

  const sent = named("interest_sent").map((e) => recOf(e, str(e.props.profile_id))).filter(keep);
  const viewed = named("profile_viewed").map((e) => recOf(e, str(e.props.profile_id))).filter((r) => passes(r.ctx, r.list));
  const exits = named("profile_exit").map((e) => ({ ...recOf(e, str(e.props.profile_id)), exit: str(e.props.exit) ?? "other", dwell: (num(e.props.dwell_ms) ?? 0) / 1000 })).filter((r) => passes(r.ctx, r.list));
  const passed = named("profile_passed").map((e) => recOf(e, str(e.props.profile_id))).filter((r) => passes(r.ctx, r.list));
  const lists = named("profiles_displayed")
    .map((e) => {
      const items = Array.isArray(e.props.items) ? (e.props.items as Props[]) : [];
      const kept = wantsCtx
        ? items.filter((item) => {
            const ctx = { ...(ctxOf(item) ?? {}), viewer_intent: str(e.props.viewer_intent) } as Ctx;
            return passes(ctxOf(item) ? ctx : null, "discover");
          })
        : items;
      return { e, count: wantsCtx ? kept.length : (num(e.props.count) ?? items.length), items: kept };
    })
    .filter((l) => !wantsCtx || l.items.length > 0);

  // ---------- interest lifecycle, from events (survives a demo reset)
  type Outcome = "replied" | "dismissed" | "closed" | "expired";
  type Life = { shown?: number; opened?: number; terminal?: { type: Outcome; ts: number; seq: number } };
  const life = new Map<string, Life>();
  const lifeOf = (id: string) => {
    let l = life.get(id);
    if (!l) life.set(id, (l = {}));
    return l;
  };
  const setTerminal = (id: string | undefined, type: Outcome, e: Ev) => {
    if (!id) return;
    const l = lifeOf(id);
    if (!l.terminal || e.seq < l.terminal.seq) l.terminal = { type, ts: e.ts, seq: e.seq };
  };
  for (const e of evs) {
    if (e.name === "inbox_displayed" && Array.isArray(e.props.items)) {
      for (const item of e.props.items as Props[]) {
        const id = str(item.interest_id);
        if (id && lifeOf(id).shown === undefined) lifeOf(id).shown = e.ts;
      }
    } else if (e.name === "interest_opened") {
      const id = str(e.props.interest_id);
      if (id && lifeOf(id).opened === undefined) lifeOf(id).opened = e.ts;
    } else if (e.name === "interest_reciprocated") setTerminal(str(e.props.original_interest_id), "replied", e);
    else if (e.name === "interest_dismissed") setTerminal(str(e.props.interest_id), "dismissed", e);
    else if (e.name === "interest_blocked" || e.name === "interest_closed") setTerminal(str(e.props.interest_id), "closed", e);
    else if (e.name === "interest_expired") setTerminal(str(e.props.interest_id), "expired", e);
  }

  const sections: Section[] = [];
  const section = (id: string, metrics: Metric[], tables: Table[] = []): Section => {
    const s: Section = { id, question: `dashSec${id}Q`, how: `dashSec${id}How`, cannotShow: `dashSec${id}Cant`, metrics, tables };
    sections.push(s);
    return s;
  };
  const m = (id: string, label: string, metric: Metric): Metric => ({ ...metric, id, label });
  const table = (id: string, title: string, columns: string[], rows: { label: string; cells: Metric[] }[]): Table => ({ id, title, columns, rows });
  const dayOf = (ts: number) => dateOnly(ts);
  const distinct = <T,>(xs: Iterable<T>) => new Set(xs).size;

  // ====================================================== 0 data quality
  const realTesterSet = realUsers(scoped);
  // Tester count for labels and thresholds = accounts that signed up (whole beta), not accounts seen in the window.
  const betaTesters = input.betaSignups ?? realTesterSet.size;
  const markers = evs.filter((e) => (e.name === "demo_seeded" || e.name === "demo_reset") && inWindow(e));
  // Events written before migration 0020 have no session, account type or context. When the time it
  // was applied is unknown, an event that names a person but has no account type stands in for it.
  const since = input.newFieldsSince ? Date.parse(input.newFieldsSince) : null;
  const noNewFields = scoped.filter((e) =>
    since !== null && !Number.isNaN(since) ? e.ts < since : e.actor !== null && (e.raw.account_type === null || e.raw.account_type === undefined),
  ).length;
  const newest = evs.length ? new Date(Math.max(...evs.map((e) => e.ts))).toISOString() : null;
  const windowDays = Math.round((toMs - fromMs) / DAY);
  const s0 = section("0", []);
  s0.tables.push(
    table("markers", "dashTMarkers", ["dashCWhen", "dashCDetail"], markers.map((e) => ({
      label: `${new Date(e.ts).toISOString().slice(0, 16).replace("T", " ")} · ${e.name === "demo_seeded" ? "dashKSeeded" : "dashKReset"}`,
      cells: [
        { ...observed("", "", num(e.props.profiles) ?? num(e.props.profiles_removed) ?? 0), label: "" },
        { ...observed("", "", e.name === "demo_reset" && e.props.forced === true ? 1 : 0), label: "" },
      ],
    }))),
  );
  if (input.integrity) {
    s0.tables.push(
      table("integrity", "dashTIntegrity", ["dashCProblems"], input.integrity.length === 0
        ? [{ label: "dashKAllClear", cells: [observed("", "", 0)] }]
        : input.integrity.map((p) => ({ label: p.check, cells: [observed("", "", p.count)] }))),
    );
  }

  // ====================================================== 1 activity & first run
  const dayList = (es: Ev[]) => {
    const byUser = new Map<string, Set<string>>();
    for (const e of es) if (e.actor && isRealActor(e)) byUser.set(e.actor, (byUser.get(e.actor) ?? new Set()).add(dayOf(e.ts)));
    return byUser;
  };
  const days = dayList(scoped);
  const returning = [...days.values()].filter((d) => d.size >= 2).length;
  const sessions = new Map<string, { user: string | null; start: number; last: number; n: number }>();
  for (const e of scoped) {
    if (!e.session || !isRealActor(e)) continue;
    const s = sessions.get(e.session) ?? { user: e.actor, start: e.ts, last: e.ts, n: 0 };
    s.start = Math.min(s.start, e.ts);
    s.last = Math.max(s.last, e.ts);
    s.n += 1;
    sessions.set(e.session, s);
  }
  const ended = [...sessions.values()].filter((s) => now.getTime() - s.last >= SESSION_IDLE_MS && s.n >= 2);
  const sessionsPerTester = new Map<string, number>();
  for (const s of sessions.values()) if (s.user) sessionsPerTester.set(s.user, (sessionsPerTester.get(s.user) ?? 0) + 1);
  const device = new Map<string, number>();
  for (const e of named("session_context")) if (isRealActor(e)) device.set(str(e.props.device) ?? "unknown", (device.get(str(e.props.device) ?? "unknown") ?? 0) + 1);

  // First-run funnel: when each tester first reached each step.
  const firstTs = (names: string[], extra?: (e: Ev) => boolean) => {
    const out = new Map<string, number>();
    for (const e of scoped) if (e.actor && isRealActor(e) && names.includes(e.name) && (!extra || extra(e)) && !out.has(e.actor)) out.set(e.actor, e.ts);
    return out;
  };
  const steps: [string, Map<string, number>][] = [
    ["dashKStepSignedIn", firstTs(["sign_in", "session_start"])],
    ["dashKStepOnboarded", firstTs(["onboarding_completed"])],
    ["dashKStepPhoto", firstTs(["profile_photos_saved"])],
    ["dashKStepList", firstTs(["profiles_displayed"], (e) => (num(e.props.count) ?? 0) > 0)],
    ["dashKStepViewed", firstTs(["profile_viewed"])],
    ["dashKStepInterest", firstTs(["interest_sent"])],
  ];
  const funnelRows = steps.map(([label, at], i) => {
    const prev = i === 0 ? null : steps[i - 1][1];
    const gaps = prev ? [...at].filter(([u]) => prev.has(u) && at.get(u)! >= prev.get(u)!).map(([u, t]) => (t - prev.get(u)!) / MIN) : [];
    return {
      label,
      cells: [
        observed("", "", at.size, at.size),
        i === 0 ? { ...observed("", "", 0), value: null, status: "hidden" as const } : ratio("", "", at.size, steps[i - 1][1].size, at.size),
        i === 0 ? { ...summary("", "", [], 0, "minutes"), value: null } : summary("", "", gaps, gaps.length, "minutes"),
      ],
    };
  });
  section("1", [
    ...(input.recentSignups
      ? [{ ...m("new_signups", "dashMNewSignups", observed("", "", input.recentSignups.count)), vars: { n: input.recentSignups.hours }, equation: "dashEqNewSignups" }]
      : []),
    m("testers_active", "dashMTestersActive", { ...observed("", "", realTesterSet.size), equation: "dashEqTestersActive" }),
    m("sign_ins", "dashMSignIns", { ...observed("", "", named("sign_in").length), equation: "dashEqSignIns" }),
    m("sign_ins_failed", "dashMSignInsFailed", { ...observed("", "", named("sign_in_failed").length), equation: "dashEqSignInsFailed" }),
    m("sessions", "dashMSessions", { ...observed("", "", sessions.size, distinct(sessionsPerTester.keys())), equation: "dashEqSessions" }),
    m("session_length", "dashMSessionLength", { ...summary("", "", ended.map((s) => (s.last - s.start) / MIN), distinct(ended.map((s) => s.user)), "minutes"), equation: "dashEqSessionLength" }),
    m("sessions_per_tester", "dashMSessionsPerTester", { ...summary("", "", [...sessionsPerTester.values()], sessionsPerTester.size, "count"), equation: "dashEqSessionsPerTester" }),
    m("return_rate", "dashMReturnRate", { ...ratio("", "", returning, days.size, days.size), equation: "dashEqReturnRate" }),
  ], [
    table("funnel", "dashTFirstRun", ["dashCTesters", "dashCStepRate", "dashCStepMinutes"], funnelRows),
    table("devices", "dashTDevices", ["dashCSessions"], [...device].map(([label, n]) => ({ label, cells: [observed("", "", n)] }))),
  ]);

  // ====================================================== 2 discovery
  const firstPool = new Map<string, number>();
  for (const l of lists) if (l.e.actor && isRealActor(l.e) && l.count > 0 && !firstPool.has(l.e.actor)) firstPool.set(l.e.actor, l.count);
  const pool = [...firstPool.values()];
  const emptyByReason = new Map<string, number>();
  for (const e of [...named("discover_empty")]) emptyByReason.set(str(e.props.reason) ?? "unknown", (emptyByReason.get(str(e.props.reason) ?? "unknown") ?? 0) + 1);
  const hidden = { photo: 0, age: 0, distance: 0, intent: 0, gender: 0, other: 0 };
  for (const e of named("profiles_filtered_out")) for (const k of Object.keys(hidden) as (keyof typeof hidden)[]) hidden[k] += num(e.props[k]) ?? 0;
  const hiddenTotal = Object.values(hidden).reduce((a, b) => a + b, 0);
  const exitReasons = ["interest", "reciprocate", "pass", "dismiss", "next", "previous", "back", "tab", "other"];
  const exitUsers = distinct(exits.map((x) => x.user));
  const viewsPerSession = new Map<string, number>();
  for (const v of viewed) if (v.e.session) viewsPerSession.set(v.e.session, (viewsPerSession.get(v.e.session) ?? 0) + 1);
  section("2", [
    m("lists", "dashMLists", { ...observed("", "", lists.length, usersIn(lists.map((l) => l.e))), equation: "dashEqLists" }),
    m("pool_median", "dashMPoolMedian", { ...summary("", "", pool, pool.length, "count"), equation: "dashEqPoolMedian" }),
    m("pool_min", "dashMPoolMin", { ...summary("", "", pool, pool.length, "count", 0), equation: "dashEqPoolMin" }),
    m("pool_max", "dashMPoolMax", { ...summary("", "", pool, pool.length, "count", 1), equation: "dashEqPoolMax" }),
    m("pool_under_5", "dashMPoolUnder5", { ...observed("", "", pool.filter((p) => p < 5).length, pool.length), equation: "dashEqPoolUnder5" }),
    m("views_per_session", "dashMViewsPerSession", { ...summary("", "", [...viewsPerSession.values()], viewsPerSession.size, "count"), equation: "dashEqViewsPerSession" }),
  ], [
    table("empty", "dashTEmpty", ["dashCLists"], [...emptyByReason].map(([label, n]) => ({ label, cells: [observed("", "", n)] }))),
    table("hidden", "dashTHidden", ["dashCProfiles", "dashCShare"], (Object.keys(hidden) as (keyof typeof hidden)[]).map((k) => ({
      label: `dashReason_${k}`,
      cells: [observed("", "", hidden[k]), ratio("", "", hidden[k], hiddenTotal, betaTesters)],
    }))),
    table("endings", "dashTEndings", ["dashCViews", "dashCShare", "dashCDwell"], exitReasons.map((r) => {
      const rows = exits.filter((x) => x.exit === r);
      return {
        label: `dashExit_${r}`,
        cells: [observed("", "", rows.length, distinct(rows.map((x) => x.user))), ratio("", "", rows.length, exits.length, exitUsers), summary("", "", rows.map((x) => x.dwell), distinct(rows.map((x) => x.user)), "seconds")],
      };
    })),
  ]);

  // ====================================================== 3 engagement by profile
  const skipsOf = exits.filter((x) => x.exit === "next" || x.exit === "previous");
  const profileKey = (r: { profile?: string; ctx: Ctx | null }) => `${r.profile ?? "?"}|${r.ctx?.profile_version ?? ""}`;
  const profileRows = new Map<string, { id: string; version: string; listed: number; viewed: number; interests: number; passes: number; skips: number }>();
  const row = (r: { profile?: string; ctx: Ctx | null }) => {
    const key = profileKey(r);
    let x = profileRows.get(key);
    if (!x) profileRows.set(key, (x = { id: r.profile ?? "?", version: r.ctx?.profile_version ?? "", listed: 0, viewed: 0, interests: 0, passes: 0, skips: 0 }));
    return x;
  };
  for (const l of lists) for (const item of l.items) row({ profile: str(item.id), ctx: ctxOf(item) }).listed += 1;
  for (const r of viewed) row(r).viewed += 1;
  for (const r of sent) row(r).interests += 1;
  for (const r of passed) row(r).passes += 1;
  for (const r of skipsOf) row(r).skips += 1;
  const ranked = [...profileRows.values()].sort((a, b) => b.viewed - a.viewed || b.interests - a.interests || a.id.localeCompare(b.id));
  const topN = Math.max(1, Math.ceil(ranked.length * 0.2));
  const totalInterests = ranked.reduce((a, r) => a + r.interests, 0);
  const profileLabel = (r: { id: string; version: string }) => {
    const p = nameOf.get(r.id);
    if (!p) return r.id;
    const current = profileVersion(p.updated_at);
    if (r.version && current && r.version !== current) return `${r.id} (earlier version)`;
    return `${p.name} · ${r.id}`;
  };
  const bandTable = (id: string, title: string, key: keyof Ctx, order: readonly string[]) => {
    const groups = order.map((band) => {
      const has = (r: { ctx: Ctx | null }) => String(r.ctx?.[key] ?? "") === band;
      return { band, v: viewed.filter(has), i: sent.filter(has), p: passed.filter(has), s: skipsOf.filter(has) };
    });
    const known = new Set(order);
    const unk = (r: { ctx: Ctx | null }) => !known.has(String(r.ctx?.[key] ?? ""));
    groups.push({ band: "unknown", v: viewed.filter(unk), i: sent.filter(unk), p: passed.filter(unk), s: skipsOf.filter(unk) });
    return table(id, title, ["dashCViewed", "dashCInterests", "dashCPasses", "dashCSkips", "dashCInterestRate"], groups.map((g) => ({
      label: g.band === "unknown" ? "dashKUnknown" : g.band,
      cells: [observed("", "", g.v.length), observed("", "", g.i.length), observed("", "", g.p.length), observed("", "", g.s.length), ratio("", "", g.i.length, g.v.length, distinct(g.v.map((r) => r.user)))],
    })));
  };
  section("3", [
    m("profiles_seen", "dashMProfilesSeen", { ...observed("", "", ranked.filter((r) => r.viewed > 0).length), equation: "dashEqProfilesSeen" }),
    m("concentration", "dashMConcentration", { ...ratio("", "", ranked.slice(0, topN).reduce((a, r) => a + r.interests, 0), totalInterests, betaTesters), equation: "dashEqConcentration" }),
  ], [
    table("profiles", "dashTProfiles", ["dashCListed", "dashCViewed", "dashCInterests", "dashCPasses", "dashCSkips", "dashCInterestRate"], ranked.slice(0, 60).map((r) => ({
      label: profileLabel(r),
      cells: [observed("", "", r.listed), observed("", "", r.viewed), observed("", "", r.interests), observed("", "", r.passes), observed("", "", r.skips), ratio("", "", r.interests, r.viewed, betaTesters)],
    }))),
    bandTable("by_relation", "dashTByRelation", "intent_relation", BANDS.relation),
    bandTable("by_age", "dashTByAge", "candidate_age_band", BANDS.age),
    bandTable("by_distance", "dashTByDistance", "distance_band", BANDS.distance),
    bandTable("by_gender", "dashTByGender", "candidate_gender", BANDS.gender),
  ]);

  // ====================================================== 4 search & filters
  const changes = named("search_criteria_changed");
  const byField = new Map<string, number>();
  let widened = 0, narrowed = 0;
  for (const e of changes) {
    const fields = Array.isArray(e.props.fields) ? (e.props.fields as string[]) : [];
    for (const field of fields) byField.set(field, (byField.get(field) ?? 0) + 1);
    const ch = (e.props.changes ?? {}) as Record<string, [unknown, unknown]>;
    for (const [field, pair] of Object.entries(ch)) {
      const [from, to] = [num(pair?.[0]), num(pair?.[1])];
      if (from === undefined || to === undefined || from === to) continue;
      const wider = field === "ageMax" || field === "maxDistanceKm" ? to > from : field === "ageMin" ? to < from : undefined;
      if (wider === true) widened += 1;
      else if (wider === false) narrowed += 1;
    }
  }
  const poolEffect = { up: 0, down: 0, same: 0 };
  for (const e of changes) {
    const mine = (evs.filter((x) => x.actor === e.actor && x.name === "profiles_displayed"));
    // By seq, not ts: events recorded in the same millisecond tie on ts. A row with no stored
    // seq has only an array-index stand-in, which is not comparable to a real one, so use ts then.
    const real = (x: Ev) => x.raw.seq !== null && x.raw.seq !== undefined && Number.isFinite(Number(x.raw.seq));
    const precedes = (a: Ev, b: Ev) => (real(a) && real(b) ? a.seq < b.seq : a.ts < b.ts);
    const before = [...mine].reverse().find((x) => precedes(x, e));
    const after = mine.find((x) => precedes(e, x));
    if (!before || !after) continue;
    const [a, b] = [num(before.props.count) ?? 0, num(after.props.count) ?? 0];
    poolEffect[b > a ? "up" : b < a ? "down" : "same"] += 1;
  }
  section("4", [
    m("changes", "dashMCriteriaChanges", { ...observed("", "", changes.length, usersIn(changes)), equation: "dashEqChanges" }),
    m("widened", "dashMWidened", { ...observed("", "", widened), equation: "dashEqWidened" }),
    m("narrowed", "dashMNarrowed", { ...observed("", "", narrowed), equation: "dashEqNarrowed" }),
  ], [
    table("fields", "dashTChangedFields", ["dashCChanges"], [...byField].map(([label, n]) => ({ label, cells: [observed("", "", n)] }))),
    table("pool", "dashTPoolEffect", ["dashCChanges"], (["up", "down", "same"] as const).map((k) => ({ label: `dashPool_${k}`, cells: [observed("", "", poolEffect[k])] }))),
  ]);

  // ====================================================== 5 allocation
  const spends = named("tokens_spent").filter(levelOk);
  const levelWords = ["standard", "high", "strong"] as const;
  const perLevel = (rs: Rec[], l: string) => rs.filter((r) => lvl(r.e) === l);
  const sentUsers = distinct(sent.map((r) => r.user));
  const testerDays = new Map<string, { spent: number; maxAfter: number }>();
  for (const e of spends) {
    if (!e.actor) continue;
    const k = `${e.actor}|${dayOf(e.ts)}`;
    const d = testerDays.get(k) ?? { spent: 0, maxAfter: 0 };
    d.spent += num(e.props.cost) ?? 0;
    d.maxAfter = Math.max(d.maxAfter, num(e.props.daily_spend_after) ?? 0);
    testerDays.set(k, d);
  }
  const unspentDays = [...testerDays.values()].filter((d) => 10 - d.maxAfter >= 1).length;
  const allowanceBand = (before: number) => (10 - before >= 7 ? "10-7" : 10 - before >= 4 ? "6-4" : "3-0");
  const bandOrder = ["10-7", "6-4", "3-0"];
  const byAllowance = bandOrder.map((band) => {
    const rs = spends.filter((e) => allowanceBand(num(e.props.daily_spend_before) ?? 0) === band);
    return { label: band, cells: levelWords.map((w) => observed("", "", rs.filter((e) => lvl(e) === w).length)) };
  });
  const rejected = named("interest_rejected").filter(levelOk);
  const rejectedBy = new Map<string, number>();
  for (const e of rejected) rejectedBy.set(str(e.props.reason) ?? "unknown", (rejectedBy.get(str(e.props.reason) ?? "unknown") ?? 0) + 1);
  const perTester = new Map<string, Rec[]>();
  for (const r of sent) if (r.user) perTester.set(r.user, [...(perTester.get(r.user) ?? []), r]);
  const labelOfTester = (id: string) => {
    const a = aliases.find((x) => x.id === id);
    return a ? `${a.alias} (${a.name})` : id;
  };
  section("5", [
    m("interests", "dashMInterests", { ...observed("", "", sent.length, sentUsers), equation: "dashEqInterests" }),
    m("first_contact", "dashMFirstContact", { ...observed("", "", sent.filter((r) => r.e.props.reciprocal !== true).length), equation: "dashEqFirstContact" }),
    m("replies", "dashMReplies", { ...observed("", "", sent.filter((r) => r.e.props.reciprocal === true).length), equation: "dashEqReplies" }),
    m("tokens_spent", "dashMTokensSpent", { ...observed("", "", spends.reduce((a, e) => a + (num(e.props.cost) ?? 0), 0), distinct(spends.map((e) => e.actor)), "tokens"), equation: "dashEqTokensSpent" }),
    m("tokens_per_day", "dashMTokensPerDay", { ...perDay("", "", spends.reduce((a, e) => a + (num(e.props.cost) ?? 0), 0), testerDays.size, distinct(spends.map((e) => e.actor))), equation: "dashEqTokensPerDay" }),
    m("cap_hits", "dashMCapHits", { ...observed("", "", named("daily_spend_limit_reached").length), equation: "dashEqCapHits" }),
    m("unspent_days", "dashMUnspentDays", { ...ratio("", "", unspentDays, testerDays.size, distinct(spends.map((e) => e.actor))), equation: "dashEqUnspentDays" }),
    m("refused", "dashMRefused", { ...observed("", "", rejected.length, distinct(rejected.map((e) => e.actor))), equation: "dashEqRefused" }),
  ], [
    table("levels", "dashTLevels", ["dashCInterests", "dashCShare"], levelWords.map((w) => ({
      label: `dashLevel_${w}`,
      cells: [observed("", "", perLevel(sent, w).length), ratio("", "", perLevel(sent, w).length, sent.length, sentUsers)],
    }))),
    table("per_tester", "dashTPerTester", levelWords.map((w) => `dashLevel_${w}`), [...perTester].map(([id, rs]) => ({
      label: labelOfTester(id),
      cells: levelWords.map((w) => observed("", "", perLevel(rs, w).length)),
    }))),
    table("by_allowance", "dashTByAllowance", levelWords.map((w) => `dashLevel_${w}`), byAllowance),
    table("refused_by", "dashTRefusedBy", ["dashCAttempts"], [...rejectedBy].map(([label, n]) => ({ label: `dashRefusal_${label}`, cells: [observed("", "", n)] }))),
  ]);

  // ====================================================== 6 compatibility & interest
  const cb = (band: string) => (r: { ctx: Ctx | null }) => r.ctx?.compat_band === band;
  const early = viewed.filter((r) => (r.position ?? 99) <= 3);
  const late = viewed.filter((r) => (r.position ?? 0) > 3);
  const withBand = (rs: Rec[]) => rs.filter((r) => r.ctx?.compat_band);
  section("6", [
    m("early_high", "dashMEarlyHigh", { ...ratio("", "", withBand(early).filter(cb("high")).length, withBand(early).length, distinct(early.map((r) => r.user))), equation: "dashEqEarlyHigh" }),
    m("late_high", "dashMLateHigh", { ...ratio("", "", withBand(late).filter(cb("high")).length, withBand(late).length, distinct(late.map((r) => r.user))), equation: "dashEqLateHigh" }),
  ], [
    bandTable("by_compat", "dashTByCompat", "compat_band", BANDS.compat),
    bandTable("relation_again", "dashTByRelation", "intent_relation", BANDS.relation),
    table("compat_level", "dashTCompatLevel", levelWords.map((w) => `dashLevel_${w}`), [...BANDS.compat].map((band) => ({
      label: band,
      cells: levelWords.map((w) => observed("", "", sent.filter((r) => cb(band)(r) && lvl(r.e) === w).length)),
    }))),
  ]);

  // ====================================================== 7 interests & matches
  type Interest = { id: string; rec: Rec; recipientType: string; level: string; first: boolean };
  const interests: Interest[] = sent.map((r) => ({
    id: str(r.e.props.interest_id) ?? "",
    rec: r,
    recipientType: accountTypeOf(r.profile) ?? "unknown",
    level: lvl(r.e) ?? "standard",
    first: r.e.props.reciprocal !== true,
  }));
  const firstContact = interests.filter((i) => i.first && !i.id.startsWith("seed-"));
  const funnelFor = (prefix: string, set: Interest[], withInbox: boolean): Metric[] => {
    const lf = (i: Interest) => life.get(i.id) ?? {};
    const outcome = (i: Interest) => lf(i).terminal?.type ?? "pending";
    const resolved = set.filter((i) => outcome(i) !== "pending");
    const t = distinct(set.map((i) => i.rec.user));
    const count = (type: string) => set.filter((i) => outcome(i) === type).length;
    const toOpen = set.filter((i) => lf(i).opened !== undefined && lf(i).opened! >= i.rec.e.ts).map((i) => (lf(i).opened! - i.rec.e.ts) / MIN);
    const toRespond = set.filter((i) => ["replied", "dismissed"].includes(outcome(i))).map((i) => (lf(i).terminal!.ts - i.rec.e.ts) / MIN);
    return [
      { ...observed("", "", set.length, t), id: `${prefix}_sent`, label: "dashMSent" },
      ...(withInbox ? [{ ...observed("", "", set.filter((i) => lf(i).shown !== undefined).length, t), id: `${prefix}_shown`, label: "dashMShown" }] : []),
      ...(withInbox ? [{ ...observed("", "", set.filter((i) => lf(i).opened !== undefined).length, t), id: `${prefix}_opened`, label: "dashMOpened" }] : []),
      { ...observed("", "", count("replied"), t), id: `${prefix}_replied`, label: "dashMReplied" },
      { ...observed("", "", count("dismissed"), t), id: `${prefix}_dismissed`, label: "dashMDismissed" },
      { ...observed("", "", count("closed"), t), id: `${prefix}_closed`, label: "dashMClosed" },
      { ...observed("", "", count("expired"), t), id: `${prefix}_expired`, label: "dashMExpired" },
      { ...observed("", "", set.length - resolved.length, t), id: `${prefix}_pending`, label: "dashMPending" },
      { ...ratio("", "", count("replied"), resolved.length, t), id: `${prefix}_replied_share`, label: "dashMRepliedShare" },
      { ...ratio("", "", count("dismissed"), resolved.length, t), id: `${prefix}_dismissed_share`, label: "dashMDismissedShare" },
      ...(withInbox ? [{ ...summary("", "", toOpen, distinct(set.map((i) => i.rec.user)), "minutes"), id: `${prefix}_time_open`, label: "dashMTimeToOpen" }] : []),
      ...(withInbox ? [{ ...summary("", "", toRespond, distinct(set.map((i) => i.rec.user)), "minutes"), id: `${prefix}_time_respond`, label: "dashMTimeToRespond" }] : []),
    ];
  };
  const toTester = firstContact.filter((i) => i.recipientType === "real");
  const toDemo = firstContact.filter((i) => i.recipientType === "demo" || i.recipientType === "sample");
  const matches = named("match_created").filter((e) => !e.synthetic && accountTypeOf(str(e.props.user_a_id)) === "real" && accountTypeOf(str(e.props.user_b_id)) === "real");
  const matchIds = new Set(matches.map((e) => str(e.props.match_id)));
  const messagesBy = new Map<string, { senders: Set<string>; first: number }>();
  for (const e of evs) {
    if (e.name !== "message_sent") continue;
    const id = str(e.props.match_id);
    if (!id || !matchIds.has(id)) continue;
    const x = messagesBy.get(id) ?? { senders: new Set<string>(), first: e.ts };
    x.senders.add(str(e.props.sender_id) ?? "");
    messagesBy.set(id, x);
  }
  const bothWrote = [...messagesBy.values()].filter((x) => x.senders.size >= 2).length;
  const firstGap = matches.filter((e) => messagesBy.has(str(e.props.match_id) ?? "")).map((e) => (messagesBy.get(str(e.props.match_id) ?? "")!.first - e.ts) / MIN).filter((g) => g >= 0);
  const unmatchBy = new Map<string, number>();
  for (const e of named("unmatch")) unmatchBy.set(str(e.props.reason) ?? "unmatch", (unmatchBy.get(str(e.props.reason) ?? "unmatch") ?? 0) + 1);
  section("7", [
    ...funnelFor("t2t", toTester, true),
    m("matches", "dashMMatches", { ...observed("", "", matches.length, usersIn(matches)), equation: "dashEqMatches" }),
    m("both_wrote", "dashMBothWrote", { ...observed("", "", bothWrote), equation: "dashEqBothWrote" }),
    m("time_first_message", "dashMTimeToFirstMessage", { ...summary("", "", firstGap, firstGap.length, "minutes"), equation: "dashEqTimeFirstMessage" }),
  ], [
    table("demo_funnel", "dashTToDemo", ["dashCInterests"], funnelFor("t2d", toDemo, false).filter((x) => ["t2d_sent", "t2d_expired", "t2d_pending", "t2d_replied"].includes(x.id)).map((x) => ({ label: x.label, cells: [{ ...x, id: "", label: "" }] }))),
    table("unmatches", "dashTUnmatches", ["dashCEvents"], [...unmatchBy].map(([label, n]) => ({ label: `dashUnmatch_${label}`, cells: [observed("", "", n)] }))),
  ]);

  // ====================================================== 8 recipients
  const recipientRows = levelWords.map((w) => {
    const set = toTester.filter((i) => i.level === w);
    const lf = (i: Interest) => life.get(i.id) ?? {};
    const t = distinct(set.map((i) => i.rec.user));
    const opened = set.filter((i) => lf(i).opened !== undefined).length;
    const replied = set.filter((i) => lf(i).terminal?.type === "replied").length;
    const dismissed = set.filter((i) => lf(i).terminal?.type === "dismissed").length;
    const closed = set.filter((i) => lf(i).terminal?.type === "closed").length;
    const toOpen = set.filter((i) => lf(i).opened !== undefined && lf(i).opened! >= i.rec.e.ts).map((i) => (lf(i).opened! - i.rec.e.ts) / MIN);
    return {
      label: `dashLevel_${w}`,
      cells: [
        observed("", "", set.length, t),
        observed("", "", set.filter((i) => lf(i).shown !== undefined).length),
        observed("", "", opened),
        observed("", "", replied),
        observed("", "", dismissed),
        observed("", "", closed),
        ratio("", "", opened, set.length, t),
        ratio("", "", replied + dismissed, set.length, t),
        summary("", "", toOpen, distinct(set.map((i) => i.rec.user)), "minutes"),
      ],
    };
  });
  // The interest every new tester receives from sample-sam: a fictional sender, reported on its own.
  const seedShown = new Set<string>();
  for (const e of evs) if (inWindow(e) && e.name === "inbox_displayed" && Array.isArray(e.props.items)) for (const item of e.props.items as Props[]) if (str(item.interest_id)?.startsWith("seed-")) seedShown.add(str(item.interest_id)!);
  const seedEvent = (name: string, key = "interest_id") => new Set(evs.filter((e) => inWindow(e) && e.name === name && str(e.props[key])?.startsWith("seed-")).map((e) => str(e.props[key])!));
  const seedOpened = seedEvent("interest_opened");
  const seedReplied = seedEvent("interest_reciprocated", "original_interest_id");
  const seedDismissed = seedEvent("interest_dismissed");
  const seedExpired = seedEvent("interest_expired");
  section("8", [], [
    table("by_level", "dashTRecipients", ["dashCDelivered", "dashCShown", "dashCOpened", "dashCReplied", "dashCDismissed", "dashCClosed", "dashCOpenRate", "dashCResponseRate", "dashCTimeToOpen"], recipientRows),
    table("seed_panel", "dashTSeedPanel", ["dashCTesters", "dashCShare"], [
      { label: "dashKSeedShown", cells: [observed("", "", seedShown.size), { ...ratio("", "", 0, 0, 0), value: null, status: "hidden" as const }] },
      { label: "dashKSeedOpened", cells: [observed("", "", seedOpened.size), ratio("", "", seedOpened.size, seedShown.size, seedShown.size)] },
      { label: "dashKSeedReplied", cells: [observed("", "", seedReplied.size), ratio("", "", seedReplied.size, seedShown.size, seedShown.size)] },
      { label: "dashKSeedDismissed", cells: [observed("", "", seedDismissed.size), ratio("", "", seedDismissed.size, seedShown.size, seedShown.size)] },
      { label: "dashKSeedExpired", cells: [observed("", "", seedExpired.size), ratio("", "", seedExpired.size, seedShown.size, seedShown.size)] },
    ]),
  ]);

  // ====================================================== 9 friction & errors
  const countBy = (name: string, key: string, prefix: string) => {
    const map = new Map<string, number>();
    for (const e of named(name)) map.set(str(e.props[key]) ?? "unknown", (map.get(str(e.props[key]) ?? "unknown") ?? 0) + 1);
    return [...map].map(([label, n]) => ({ label: `${prefix}${label}`, cells: [observed("", "", n)] }));
  };
  const refusalRate: number[] = [];
  for (const user of realTesterSet) {
    const a = rejected.filter((e) => e.actor === user).length;
    const b = sent.filter((r) => r.user === user).length;
    if (a + b > 0) refusalRate.push((a / (a + b)) * 100);
  }
  const allDwell = exits.map((x) => x.dwell);
  section("9", [
    m("onboarding_refused", "dashMOnboardingRefused", { ...observed("", "", named("onboarding_failed").length), equation: "dashEqOnboardingRefused" }),
    m("photo_failures", "dashMPhotoFailures", { ...observed("", "", named("profile_photos_failed").length), equation: "dashEqPhotoFailures" }),
    m("client_errors", "dashMClientErrors", { ...observed("", "", named("client_error").length, usersIn(named("client_error"))), equation: "dashEqClientErrors" }),
    m("empty_views", "dashMEmptyViews", { ...observed("", "", named("discover_empty").length + named("inbox_empty").length), equation: "dashEqEmptyViews" }),
    m("sign_outs", "dashMSignOuts", { ...observed("", "", named("sign_out").length), equation: "dashEqSignOuts" }),
    m("refused_rate", "dashMRefusedRate", { ...summary("", "", refusalRate, refusalRate.length, "percent"), equation: "dashEqRefusedRate" }),
    m("dwell_p25", "dashMDwellP25", { ...summary("", "", allDwell, exitUsers, "seconds", 0.25), equation: "dashEqDwellP25" }),
    m("dwell_p50", "dashMDwellP50", { ...summary("", "", allDwell, exitUsers, "seconds", 0.5), equation: "dashEqDwellP50" }),
    m("dwell_p75", "dashMDwellP75", { ...summary("", "", allDwell, exitUsers, "seconds", 0.75), equation: "dashEqDwellP75" }),
  ], [
    table("screens", "dashTScreens", ["dashCViews"], countBy("screen_viewed", "screen", "dashScreen_")),
    table("client_errors", "dashTClientErrors", ["dashCEvents"], countBy("client_error", "category", "dashErrorKind_")),
    table("onboarding", "dashTOnboarding", ["dashCEvents"], countBy("onboarding_failed", "error", "dashOnboardingError_")),
  ]);

  // The quality section reports what the filters could not use, now that every section has run.
  const warnings: Metric[] = [];
  const retentionMetrics: Metric[] = [];
  if (input.retention) {
    const { lastPurgeAt, withoutAgreement } = input.retention;
    retentionMetrics.push(m("last_purge", "dashMLastPurge", { ...observed("", "", 0, 0, "text"), value: lastPurgeAt }));
    if (withoutAgreement !== null) retentionMetrics.push(m("without_agreement", "dashMWithoutAgreement", observed("", "", withoutAgreement)));
    const stale = !lastPurgeAt || now.getTime() - new Date(lastPurgeAt).getTime() > 2 * DAY;
    if (stale) warnings.push(m("warn_no_purge", "dashWarnNoPurge", observed("", "", 0)));
    if (withoutAgreement) warnings.push(m("warn_no_agreement", "dashWarnNoAgreement", observed("", "", withoutAgreement)));
  }
  if (windowDays < 7) warnings.push(m("warn_short", "dashWarnShortWindow", observed("", "", windowDays)));
  if (betaTesters < MIN_TESTERS) warnings.push(m("warn_few_testers", "dashWarnFewTesters", observed("", "", betaTesters)));
  if (noContext > 0) warnings.push(m("warn_no_context", "dashWarnNoContext", observed("", "", noContext)));
  if (input.truncated) warnings.push(m("warn_truncated", "dashWarnTruncated", observed("", "", 1)));
  s0.metrics = [
    m("events", "dashMEvents", { ...observed("", "", scoped.length, betaTesters), equation: "dashEqEvents" }),
    m("test_data_left_out", "dashMTestDataLeftOut", { ...observed("", "", testData.length), equation: "dashEqTestDataLeftOut" }),
    m("before_new_fields", "dashMBeforeNewFields", { ...observed("", "", noNewFields), equation: "dashEqBeforeNewFields" }),
    m("testers", "dashMTesters", { ...observed("", "", betaTesters), equation: "dashEqTesters" }),
    m("no_context", "dashMNoContext", { ...observed("", "", noContext), equation: "dashEqNoContext" }),
    m("window_days", "dashMWindowDays", { ...observed("", "", windowDays), equation: "dashEqWindowDays" }),
    ...retentionMetrics,
    ...warnings,
  ];

  return {
    generatedAt: now.toISOString(),
    filters: f,
    testers: aliases,
    seeds: input.seeds,
    resets: input.resets ?? [],
    newestEventAt: newest,
    truncated: Boolean(input.truncated),
    sections,
  };
}

/** A per-day average of counts: calculated, shown only from 10 observations (tester-days). */
function perDay(id: string, label: string, total: number, observations: number, testers: number): Metric {
  const status = sampleStatus(observations);
  return {
    id,
    label,
    kind: "calculated",
    unit: "tokens",
    value: status === "hidden" || observations === 0 ? null : round1(total / observations),
    numerator: total,
    denominator: observations,
    testers,
    status,
    anecdotal: testers < MIN_TESTERS,
  };
}

// ------------------------------------------------------------------ export

/** Every metric on the dashboard, one row each, exactly as shown (tables flattened). */
export function flattenMetrics(d: Dashboard): { section: string; metric: string; m: Metric }[] {
  const out: { section: string; metric: string; m: Metric }[] = [];
  for (const s of d.sections) {
    for (const x of s.metrics) out.push({ section: s.id, metric: x.id, m: x });
    for (const t of s.tables) {
      for (const r of t.rows) {
        r.cells.forEach((c, i) => out.push({ section: s.id, metric: `${t.id}.${r.label}.${t.columns[i] ?? i}`, m: c }));
      }
    }
  }
  return out;
}

const cell = (value: unknown) => {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** The metrics CSV: the numbers in the file are the numbers on screen. */
export function metricsCsv(d: Dashboard, options: { alias?: boolean } = {}): string {
  const head = "section,metric,kind,numerator,denominator,n,value,unit,testers,sample_status,anecdotal,filters,window_from,window_to,generated_at";
  const hide = (text: string) => (options.alias ? aliasLabel(text, d.testers) : text);
  const filters = hide(JSON.stringify(d.filters));
  const lines = flattenMetrics(d).map(({ section, metric, m: x }) =>
    [section, hide(metric), x.kind, x.numerator, x.denominator, x.n, x.value, x.unit, x.testers, x.status, x.anecdotal, filters, d.filters.from, d.filters.to, d.generatedAt].map(cell).join(","),
  );
  return `${[head, ...lines].join("\n")}\n`;
}

/** Events that pass the date, tester, test-data and demo-version filters, for the events CSV. */
export function eventsInFilters<T extends MetricEvent>(events: T[], f: DashboardFilters, seeds: Seed[]): T[] {
  const fromMs = Date.parse(`${f.from}T00:00:00Z`);
  const toMs = Date.parse(`${f.to}T00:00:00Z`) + DAY;
  const testerSet = f.testers ? new Set(f.testers) : null;
  const evs = normalize(events, seeds);
  const keep = new Set<MetricEvent>();
  for (const e of evs) {
    if (e.ts < fromMs || e.ts >= toMs) continue;
    if (!f.includeTestData && e.synthetic) continue;
    if (testerSet && !(e.actor !== null && testerSet.has(e.actor))) continue;
    if (f.version && e.version !== f.version) continue;
    keep.add(e.raw);
  }
  return events.filter((e) => keep.has(e));
}

