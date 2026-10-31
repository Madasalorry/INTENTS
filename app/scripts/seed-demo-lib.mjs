// Demo Stage C2: seed and reset the demo population (seed/demo.config.json).
// Shared by scripts/seed-demo.mjs (Postgres) and its tests (PGLite). `query` is
// any (text, params) => Promise<rows> function.
//
// Seed ids are `demo-<n>` with is_sample = true. Re-running upserts. Reset deletes
// only demo-* rows and anything that references them, except `events`, which are
// append-only (migrations/0005_events.sql); those stay, tagged by user_id.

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
      photos: [config.photo],
      age_min: Math.max(18, p.age - 15),
      age_max: Math.min(80, p.age + 15),
      max_distance_km: radius,
    };
  });
}

/** Inserts or updates every demo profile and gives new ones a token account. */
export async function seedDemo(query, config) {
  const rows = buildDemoRows(config);
  for (const r of rows) {
    await query(
      `insert into profiles (
         user_id, display_name, age, city, distance_km, intent, copy_mode, casual_style,
         gender, show_me, interests, bio, kids, smoking, drinking, prompts, photos, photo,
         age_min, age_max, max_distance_km, is_sample, latitude, longitude
       ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14,$15,$16::jsonb,$17::jsonb,'has',$18,$19,$20,true,$21,$22)
       on conflict (user_id) do update set
         display_name = excluded.display_name, age = excluded.age, city = excluded.city,
         distance_km = excluded.distance_km, intent = excluded.intent,
         copy_mode = excluded.copy_mode, casual_style = excluded.casual_style,
         gender = excluded.gender, show_me = excluded.show_me, interests = excluded.interests,
         bio = excluded.bio, kids = excluded.kids, smoking = excluded.smoking,
         drinking = excluded.drinking, prompts = excluded.prompts, photos = excluded.photos,
         photo = 'has', age_min = excluded.age_min, age_max = excluded.age_max,
         max_distance_km = excluded.max_distance_km, is_sample = true,
         latitude = excluded.latitude, longitude = excluded.longitude, updated_at = now()`,
      [
        r.user_id, r.display_name, r.age, r.city, r.distance_km, r.intent, r.copy_mode, r.casual_style,
        r.gender, r.show_me, JSON.stringify(r.interests), r.bio, r.kids, r.smoking, r.drinking,
        JSON.stringify(r.prompts), JSON.stringify(r.photos), r.age_min, r.age_max, r.max_distance_km,
        r.latitude, r.longitude,
      ],
    );
    await query(
      `insert into token_accounts (user_id, balance, daily_spend, day_key)
       values ($1, 10, 0, to_char(now() at time zone 'utc', 'YYYY-MM-DD'))
       on conflict (user_id) do nothing`,
      [r.user_id],
    );
  }
  return rows.length;
}

/** Deletes demo-* profiles and every row that points at them (not events). */
export async function resetDemo(query) {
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
    `delete from profiles where user_id like $1`,
  ];
  for (const text of steps) await query(text, [like]);
}
