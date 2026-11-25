#!/usr/bin/env node
/**
 * Import a Gemini profile pack for new AI-photo profiles (SIM-01, docs/demo/SIM_PROFILES.md).
 *
 *   node scripts/sim-import.mjs <pack.zip | folder> --round 3 [--rename "Old Name=New Name"] [--dry-run]
 *
 * The pack holds NN_first_last_sex_age.png files plus profile_details.md
 * (| Image number | Name | Sex | Age | Location |). Images are accepted as given and never opened:
 * the script only checks that every table row has exactly one file whose name matches its
 * number, name, sex and age.
 *
 * Without --dry-run it:
 *  - copies the images to public/uploads/sim/sim-NN.png, continuing after the highest NN there
 *    (so the "AI-generated photo" label applies: isAiPhoto in src/lib/intents-photos.ts);
 *  - appends rows to public/uploads/sim/README.md and a round section to docs/demo/SIM_PROFILES.md;
 *  - keeps the pack's table as docs/demo/sim-packs/round-N-profile_details.md;
 *  - writes docs/demo/sim-packs/round-N.sql: one transaction that creates the profiles
 *    (ids sim-gNN, is_sample = true, first name only, towns and intents rotated) and their
 *    INTENTS accounts. Nothing touches a database: the owner pastes the SQL in the Neon console,
 *    rehearsal branch first, after the PR is merged and the pictures are live.
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SIM_DIR = join(ROOT, "public", "uploads", "sim");
const PACKS_DIR = join(ROOT, "docs", "demo", "sim-packs");
const README = join(SIM_DIR, "README.md");
const DOC = join(ROOT, "docs", "demo", "SIM_PROFILES.md");
const PLACES = JSON.parse(readFileSync(join(ROOT, "src", "lib", "uk-places.json"), "utf8")).places;

// Owner decisions 2026-11-25: spread across nearby towns, rotate intents, is_sample = true.
const TOWNS = ["Watford", "St Albans", "Guildford", "Reading", "Croydon", "Kingston", "Slough", "Harlow", "Enfield", "Bromley", "Woking", "Dartford"];
const INTENTS = ["relationship", "dating", "drinks", "not_sure", "explore", "nsa"];
const LONDON = PLACES.london;

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const dryRun = flag("--dry-run");
const round = option("--round");
const source = args.find((a, i) => !a.startsWith("--") && !["--round", "--rename"].includes(args[i - 1]));
const renames = new Map(
  args.flatMap((a, i) => (args[i - 1] === "--rename" ? [a.split("=").map((s) => s.trim())] : [])),
);

function fail(message) {
  console.error(`[sim-import] ${message} Nothing changed.`);
  process.exit(1);
}
if (!source || !round) fail('Usage: node scripts/sim-import.mjs <pack.zip|folder> --round N [--rename "Old=New"] [--dry-run].');
if (!existsSync(source)) fail(`${source} not found.`);

// 1. Unpack into a fresh, empty folder (a zip is untrusted input).
let packDir = source;
if (statSync(source).isFile()) {
  packDir = mkdtempSync(join(tmpdir(), "sim-pack-"));
  execFileSync("unzip", ["-q", source, "-d", packDir]);
}
const files = readdirSync(packDir);
const mdName = files.find((f) => f.toLowerCase() === "profile_details.md");
if (!mdName) fail("profile_details.md is missing from the pack.");
const pngs = files.filter((f) => f.toLowerCase().endsWith(".png"));

// 2. Parse the table.
const slug = (s) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const tableText = readFileSync(join(packDir, mdName), "utf8");
const rows = tableText
  .split("\n")
  .map((line) => line.trim())
  .filter((line) => /^\|\s*\d+\s*\|/.test(line))
  .map((line) => {
    const [num, name, sex, age, location] = line.split("|").slice(1, -1).map((c) => c.trim());
    return { num, name, sex: sex.toLowerCase(), age: Number(age), location };
  });
if (!rows.length) fail("profile_details.md has no table rows.");

// 3. Each row must have exactly one matching file: NN_<name>_<sex>_<age>.png. Images are not opened.
const problems = [];
for (const row of rows) {
  if (!["male", "female"].includes(row.sex)) problems.push(`${row.num}: sex "${row.sex}" is not Male or Female`);
  if (!Number.isInteger(row.age) || row.age < 18 || row.age > 99) problems.push(`${row.num}: age "${row.age}" is not 18-99`);
  const expected = `${row.num}_${slug(row.name)}_${row.sex}_${row.age}.png`;
  const found = pngs.filter((f) => f.startsWith(`${row.num}_`));
  if (found.length !== 1) problems.push(`${row.num}: expected one file starting ${row.num}_, found ${found.length}`);
  else if (found[0] !== expected) problems.push(`${row.num}: file ${found[0]} does not match table (${expected})`);
  else row.file = found[0];
}
const extra = pngs.filter((f) => !rows.some((r) => r.file === f));
if (extra.length) problems.push(`files not in the table: ${extra.join(", ")}`);
if (problems.length) fail(`Table and files don't match:\n  ${problems.join("\n  ")}\n`);

// 4. Next free picture numbers.
const used = readdirSync(SIM_DIR).map((f) => /^sim-(\d+)\.png$/.exec(f)?.[1]).filter(Boolean).map(Number);
let next = (used.length ? Math.max(...used) : 0) + 1;
const km = ([a, b], [c, d]) => {
  const r = Math.PI / 180;
  const h = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(h)));
};
const plan = rows.map((row, i) => {
  const nn = String(next++).padStart(2, "0");
  const fullName = renames.get(row.name) ?? row.name;
  const town = TOWNS[i % TOWNS.length];
  const coords = PLACES[town.toLowerCase()];
  if (!coords) fail(`town ${town} is not in uk-places.json.`);
  return {
    ...row,
    fullName,
    first: fullName.split(" ")[0],
    gender: row.sex === "male" ? "man" : "woman",
    id: `sim-g${nn}`,
    pic: `/uploads/sim/sim-${nn}.png`,
    target: `sim-${nn}.png`,
    town,
    coords,
    distance: km(LONDON, coords),
    intent: INTENTS[i % INTENTS.length],
  };
});

// 5. Report.
console.log(`[sim-import] round ${round}: ${plan.length} profiles, table and files match.${dryRun ? " (dry run)" : ""}`);
for (const p of plan) {
  console.log(`  ${p.num} ${p.fullName} (${p.gender}, ${p.age}) -> ${p.target} as ${p.id}, ${p.town}, ${p.intent}`);
}

// 6. SQL for the Neon console.
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const values = plan
  .map(
    (p) =>
      `  (${q(p.id)}, ${q(p.first)}, ${p.age}, ${q(p.town)}, ${p.distance}, ${p.coords[0]}, ${p.coords[1]}, ${q(p.intent)}, ${q(p.gender)}, ${q(p.pic)})`,
  )
  .join(",\n");
const sql = `-- SIM-01 round ${round}: ${plan.length} new AI-photo profiles (generated by scripts/sim-import.mjs).
-- Run AFTER the PR is merged and the pictures return 200. Rehearsal branch first, then production.
begin;
insert into profiles
  (user_id, display_name, age, city, distance_km, latitude, longitude, intent,
   intent_dealbreaker, gender, show_me, photos, photo, age_min, age_max, max_distance_km, is_sample)
select v.id, v.name, v.age, v.city, v.km, v.lat, v.lon, v.intent,
       null, v.gender, 'everyone', jsonb_build_array(v.pic), v.pic, 18, 60, 100, true
from (values
${values}
) as v(id, name, age, city, km, lat, lon, intent, gender, pic)
on conflict (user_id) do nothing;
insert into token_accounts (user_id, balance, daily_spend, day_key)
select v.id, 10, 0, to_char(now() at time zone 'utc', 'YYYY-MM-DD')
from (values ${plan.map((p) => `(${q(p.id)})`).join(", ")}) as v(id)
on conflict (user_id) do nothing;
commit;

-- Check: expect ${plan.length} rows.
select user_id, display_name, gender, age, city, intent, photo, is_sample
from profiles where user_id in (${plan.map((p) => q(p.id)).join(", ")}) order by user_id;
`;

if (dryRun) {
  console.log("\n" + sql);
  process.exit(0);
}

// 7. Copy files and write the docs.
mkdirSync(PACKS_DIR, { recursive: true });
for (const p of plan) copyFileSync(join(packDir, p.file), join(SIM_DIR, p.target));
writeFileSync(join(PACKS_DIR, `round-${round}.sql`), sql);
writeFileSync(join(PACKS_DIR, `round-${round}-profile_details.md`), tableText);

const readme = readFileSync(README, "utf8").replace(/\n*$/, "\n");
writeFileSync(README, readme + plan.map((p) => `| ${p.target} | ${p.num} ${p.fullName} (round ${round}) | ${p.id} |\n`).join(""));

const renamed = [...renames].map(([a, b]) => `${a} → ${b}`).join("; ");
const doc = readFileSync(DOC, "utf8").replace(/\n*$/, "\n");
writeFileSync(
  DOC,
  doc +
    `
## Round ${round}: ${plan.length} new profiles (scripts/sim-import.mjs)
Source: Google Gemini (owner). Pack table kept as \`docs/demo/sim-packs/round-${round}-profile_details.md\`; SQL in \`docs/demo/sim-packs/round-${round}.sql\`. New profiles, \`is_sample = true\`, towns spread around London, intents rotated (owner decisions 2026-11-25).${renamed ? ` Renamed in docs: ${renamed}.` : ""}

| Profile | Picture | Name, sex, age | Town | Intent |
| :-- | :-- | :-- | :-- | :-- |
${plan.map((p) => `| ${p.id} | ${p.target} | ${p.first} (${p.fullName}), ${p.gender}, ${p.age} | ${p.town} | ${p.intent} |`).join("\n")}
`,
);
console.log(`\n[sim-import] wrote ${plan.length} pictures, README, SIM_PROFILES.md and docs/demo/sim-packs/round-${round}.sql (${basename(packDir)}).`);
