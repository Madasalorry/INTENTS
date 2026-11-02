// Demo Stage C2: seed and reset the demo population (seed/demo.config.json).
// Shared by scripts/seed-demo.mjs (Postgres) and its tests (PGLite). `query` is
// any (text, params) => Promise<rows> function.
//
// Seed ids are `demo-<n>` with is_sample = true. Re-running upserts. Reset deletes
// only demo-* rows and anything that references them, except `events`, which are
// append-only (migrations/0005_events.sql); those stay, tagged by user_id.
//
// Reset is guarded: it refuses while a real tester has rows that point at a demo profile
// (interests, matches, messages, passes, blocks, reports). Testing builds (DEMO_MODE=true) may
// force it; those testers then get a fresh token account (balance 10, spent today 0).
// Seed and reset each leave an event (demo_seeded / demo_reset) so history can be tied to a
// version of the demo population: ids such as demo-3 are re-used.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// City coordinates for the distance between people (DISC-01, D2). Same table and same name
// normalisation as src/lib/intents-geo.ts, which this plain script cannot import.
const PLACES = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../src/lib/uk-places.json"), "utf8"),
).places;
const normalizePlace = (text) =>
  String(text ?? "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();

const INTENTS = ["relationship", "dating", "drinks", "not_sure", "explore", "nsa"];
const STYLES = ["fun", "fwb", "consistent", "exploring", "chat_first", "dtf"];
const GENDERS = ["man", "woman", "non_binary", "prefer_not"];
const SHOW_ME = ["everyone", "men", "women", "non_binary"];
const KIDS = ["", "wants kids", "has kids", "doesn't want kids", "not sure"];
const HABIT = ["", "no", "sometimes", "yes"];

export const DEMO_PREFIX = "demo-";

/** The profile's picture: its own `photo`, else the config's `photoPattern` with {n} filled in, else `photo`. */
export function photoFor(config, p) {
  if (p.photo) return p.photo;
  return config.photoPattern ? config.photoPattern.replace("{n}", String(p.n)) : config.photo;
}

const LEVEL_KEYS = ["standard", "high", "strong"];

/**
 * An autonomous profile's behaviour (docs/demo/AUTOPILOT.md), checked and stored on the row as
 * `profiles.autopilot`. Same limits as `parseAutopilot` in src/lib/intents-autopilot.ts, which this
 * plain script cannot import; a test keeps the two in step.
 */
export function buildAutopilot(config, p, fail) {
  if (p.autopilot === undefined) return null;
  const persona = config.personas?.[p.autopilot];
  if (!persona) fail(`unknown autopilot persona ${p.autopilot}`);
  const num = (v) => typeof v === "number" && Number.isFinite(v);
  if (!num(persona.initiate) || persona.initiate < 0 || persona.initiate > 1) fail("persona initiate must be 0 to 1");
  const weights = LEVEL_KEYS.map((k) => persona.levels?.[k]);
  if (!weights.every((w) => num(w) && w >= 0) || weights.reduce((a, b) => a + b, 0) <= 0) fail("persona levels need weights, not all zero");
  const reply = persona.reply ?? {};
  if (!num(reply.match) || !num(reply.dismiss) || reply.match < 0 || reply.dismiss < 0 || reply.match + reply.dismiss > 1) {
    fail("persona reply match and dismiss must be 0 or more and add up to 1 at most");
  }
  const delay = persona.delayMinutes;
  if (!Array.isArray(delay) || delay.length !== 2 || !delay.every(num) || delay[0] < 0 || delay[1] < delay[0] || delay[1] > 7 * 24 * 60) {
    fail("persona delayMinutes must be [low, high] up to 7 days");
  }
  return {
    persona: p.autopilot,
    initiate: persona.initiate,
    levels: Object.fromEntries(LEVEL_KEYS.map((k, i) => [k, weights[i]])),
    reply: { match: reply.match, dismiss: reply.dismiss },
    delayMinutes: [delay[0], delay[1]],
  };
}

/** Checks the config and turns it into profile rows. Throws on the first problem. */
export function buildDemoRows(config) {
  const radius = Number(config.radiusKm);
  if (!config.centre || !(radius > 0)) throw new Error("config needs a centre and radiusKm");
  const seen = { n: new Set(), town: new Set() };
  return config.profiles.map((p) => {
    const where = `profile ${p.n}`;
    const fail = (msg) => {
      throw new Error(`${where}: ${msg}`);
    };
    if (!Number.isInteger(p.n) || p.n < 1 || seen.n.has(p.n)) fail("n must be a unique positive integer");
    if (seen.town.has(p.town)) fail(`town ${p.town} is used twice`);
    seen.n.add(p.n);
    seen.town.add(p.town);
    if (!p.name || !p.town) fail("name and town are required");
    if (!Number.isInteger(p.age) || p.age < 18 || p.age > 60) fail("age must be 18 to 60");
    if (!Number.isInteger(p.km) || p.km < 0 || p.km > radius) fail(`km must be 0 to ${radius}`);
    if (!INTENTS.includes(p.intent)) fail(`unknown intent ${p.intent}`);
    if (p.style && (p.intent !== "nsa" || !STYLES.includes(p.style))) fail("casual style needs intent nsa and a known style");
    if (!GENDERS.includes(p.gender) || !SHOW_ME.includes(p.showMe)) fail("bad gender or showMe");
    const interests = p.interests ?? [];
    if (interests.length > 8 || interests.some((i) => typeof i !== "string" || !i || i.length > 30)) fail("bad interests");
    const kids = p.kids ?? "";
    const smoking = p.smoking ?? "no";
    const drinking = p.drinking ?? "";
    if (!KIDS.includes(kids) || !HABIT.includes(smoking) || !HABIT.includes(drinking)) fail("bad kids/smoking/drinking");
    const prompts = p.prompt ? [{ question: p.prompt[0], answer: p.prompt[1] }] : [];
    return {
      user_id: `${DEMO_PREFIX}${p.n}`,
      display_name: p.name,
      age: p.age,
      city: p.town,
      distance_km: p.km,
      latitude: PLACES[normalizePlace(p.town)]?.[0] ?? null,
      longitude: PLACES[normalizePlace(p.town)]?.[1] ?? null,
      intent: p.intent,
      copy_mode: p.style ? "casual" : "standard",
      casual_style: p.style ?? null,
      gender: p.gender,
      show_me: p.showMe,
      interests,
      bio: p.bio ?? "",
      kids,
      smoking,
      drinking,
      prompts,
      photos: [photoFor(config, p)],
      age_min: Math.max(18, p.age - 15),
      age_max: Math.min(80, p.age + 15),
      max_distance_km: radius,
      autopilot: buildAutopilot(config, p, fail),
    };
  });
}

/** A short fingerprint of the demo population, so events can be tied to the version seeded. */
export function configVersion(config) {
  return createHash("sha256").update(JSON.stringify(config)).digest("hex").slice(0, 12);
}

/** System events (no user): the demo population was seeded or reset. Same shape as record(). */
async function recordSystem(query, name, props) {
  await query(
    `insert into events (id, name, user_id, subject_id, props) values ($1, $2, null, null, $3::jsonb)`,
    [`evt-${crypto.randomUUID()}`, name, JSON.stringify({ ...props, timestamp: new Date().toISOString() })],
  );
}

/** Inserts or updates every demo profile and gives new ones a token account. */
export async function seedDemo(query, config) {
  const rows = buildDemoRows(config);
  for (const r of rows) {
    await query(
      `insert into profiles (
         user_id, display_name, age, city, distance_km, intent, copy_mode, casual_style,
         gender, show_me, interests, bio, kids, smoking, drinking, prompts, photos, photo,
         age_min, age_max, max_distance_km, is_sample, latitude, longitude, autopilot
       ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14,$15,$16::jsonb,$17::jsonb,'has',$18,$19,$20,true,$21,$22,$23::jsonb)
       on conflict (user_id) do update set
         display_name = excluded.display_name, age = excluded.age, city = excluded.city,
         distance_km = excluded.distance_km, intent = excluded.intent,
         copy_mode = excluded.copy_mode, casual_style = excluded.casual_style,
         gender = excluded.gender, show_me = excluded.show_me, interests = excluded.interests,
         bio = excluded.bio, kids = excluded.kids, smoking = excluded.smoking,
         drinking = excluded.drinking, prompts = excluded.prompts, photos = excluded.photos,
         photo = 'has', age_min = excluded.age_min, age_max = excluded.age_max,
         max_distance_km = excluded.max_distance_km, is_sample = true,
         latitude = excluded.latitude, longitude = excluded.longitude, autopilot = excluded.autopilot,
         updated_at = now()`,
      [
        r.user_id, r.display_name, r.age, r.city, r.distance_km, r.intent, r.copy_mode, r.casual_style,
        r.gender, r.show_me, JSON.stringify(r.interests), r.bio, r.kids, r.smoking, r.drinking,
        JSON.stringify(r.prompts), JSON.stringify(r.photos), r.age_min, r.age_max, r.max_distance_km,
        r.latitude, r.longitude, r.autopilot ? JSON.stringify(r.autopilot) : null,
      ],
    );
    await query(
      `insert into token_accounts (user_id, balance, daily_spend, day_key)
       values ($1, 10, 0, to_char(now() at time zone 'utc', 'YYYY-MM-DD'))
       on conflict (user_id) do nothing`,
      [r.user_id],
    );
  }
  await recordSystem(query, "demo_seeded", { profiles: rows.length, config_version: configVersion(config) });
  return rows.length;
}

// Real testers are everyone who is not a demo-* or sample-* profile.
const REAL = (column) => `${column} not like 'demo-%' and ${column} not like 'sample-%'`;
const DEMO = (column) => `${column} like 'demo-%'`;
const TOUCHING = (a, b) => `((${DEMO(a)} and ${REAL(b)}) or (${DEMO(b)} and ${REAL(a)}))`;

/**
 * Rows a real tester has that point at a demo profile, by table. A reset deletes these.
 * `{}` when there are none.
 */
export async function realUserImpact(query) {
  const counts = {
    interests: `select count(*)::int as n from interests where ${TOUCHING("sender_id", "recipient_id")}`,
    matches: `select count(*)::int as n from matches where ${TOUCHING("user_a_id", "user_b_id")}`,
    messages: `select count(*)::int as n from messages where match_id in (select id from matches where ${TOUCHING("user_a_id", "user_b_id")})`,
    passes: `select count(*)::int as n from passes where ${TOUCHING("user_id", "passed_id")}`,
    blocks: `select count(*)::int as n from blocks where ${TOUCHING("blocker_id", "blocked_id")}`,
    reports: `select count(*)::int as n from reports where ${TOUCHING("reporter_id", "reported_id")}`,
  };
  const out = {};
  for (const [table, text] of Object.entries(counts)) {
    const n = (await query(text))[0].n;
    if (n > 0) out[table] = n;
  }
  return out;
}

/**
 * The real testers a reset affects: everyone who has a row (interest, match, pass, block or
 * report) pointing at a demo profile. Returns their current account, for the event record.
 */
export async function affectedTesters(query) {
  const other = (a, b) => `case when ${DEMO(a)} then ${b} else ${a} end`;
  const sources = [
    ["interests", "sender_id", "recipient_id"],
    ["matches", "user_a_id", "user_b_id"],
    ["passes", "user_id", "passed_id"],
    ["blocks", "blocker_id", "blocked_id"],
    ["reports", "reporter_id", "reported_id"],
  ];
  const ids = sources.map(([table, a, b]) => `select ${other(a, b)} as user_id from ${table} where ${TOUCHING(a, b)}`).join(" union ");
  return query(
    `select t.user_id, t.balance, t.daily_spend, t.day_key
     from token_accounts t where t.user_id in (${ids}) order by t.user_id`,
  );
}

export class ResetRefused extends Error {
  constructor(message, impact) {
    super(message);
    this.name = "ResetRefused";
    this.impact = impact;
  }
}

/**
 * Deletes demo-* profiles and every row that points at them (not events).
 *
 * If real testers have rows that point at demo profiles, it refuses (ResetRefused, nothing
 * deleted) unless `force` is set. `force` is for testing builds only, so it also needs
 * `demoMode` (DEMO_MODE=true). A forced reset gives each affected tester a fresh token account
 * (balance 10, daily spend 0, today's UTC day), and writes a `demo_reset` event with the counts
 * and what each account held before. Without any real rows it behaves as before.
 * Returns { removed, impact, reset }.
 */
export async function resetDemo(query, { force = false, demoMode = false } = {}) {
  const impact = await realUserImpact(query);
  const touched = Object.keys(impact).length > 0;
  if (touched && !force) {
    const list = Object.entries(impact).map(([table, n]) => `${n} ${table}`).join(", ");
    throw new ResetRefused(
      `real testers have rows that point at demo profiles (${list}). ` +
        `To reset anyway on a testing build: DEMO_MODE=true npm run seed:demo -- --reset --force-real-users`,
      impact,
    );
  }
  if (touched && !demoMode) {
    throw new ResetRefused(
      "--force-real-users is for testing builds only and needs DEMO_MODE=true.",
      impact,
    );
  }

  const reset = touched ? await affectedTesters(query) : [];
  for (const { user_id } of reset) {
    await query(
      `update token_accounts
       set balance = 10, daily_spend = 0, day_key = to_char(now() at time zone 'utc', 'YYYY-MM-DD')
       where user_id = $1`,
      [user_id],
    );
  }

  const like = `${DEMO_PREFIX}%`;
  const demoMatches = `select id from matches where user_a_id like $1 or user_b_id like $1`;
  const steps = [
    `delete from message_flags where match_id in (${demoMatches}) or reporter_id like $1 or sender_id like $1`,
    `delete from messages where match_id in (${demoMatches}) or sender_id like $1`,
    `delete from matches where user_a_id like $1 or user_b_id like $1`,
    `delete from interests where sender_id like $1 or recipient_id like $1`,
    `delete from passes where user_id like $1 or passed_id like $1`,
    `delete from blocks where blocker_id like $1 or blocked_id like $1`,
    `delete from reports where reporter_id like $1 or reported_id like $1`,
    `delete from seen_notices where user_id like $1`,
    `delete from photo_files where owner_id like $1`,
    `delete from token_accounts where user_id like $1`,
  ];
  for (const text of steps) await query(text, [like]);
  const removed = (await query(`delete from profiles where user_id like $1 returning user_id`, [like])).length;

  await recordSystem(query, "demo_reset", {
    profiles_removed: removed,
    forced: touched,
    real_user_rows_removed: impact,
    tokens_reset: reset.map((row) => ({
      user_id: row.user_id,
      balance_before: Number(row.balance),
      daily_spend_before: Number(row.daily_spend),
    })),
  });
  return { removed, impact, reset };
}
