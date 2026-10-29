import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { cleanDetails } from "../src/lib/intents-profile.ts";

const tooLong = cleanDetails({ bio: "x".repeat(281), heightCm: null, kids: "", smoking: "", drinking: "", prompts: [] });
const ok = cleanDetails({
  bio: "Hello",
  heightCm: 180,
  kids: "not sure",
  smoking: "no",
  drinking: "sometimes",
  prompts: [{ question: "A Sunday", answer: "Market, then home." }],
});
const four = cleanDetails({
  bio: "",
  heightCm: null,
  kids: "",
  smoking: "",
  drinking: "",
  prompts: [1, 2, 3, 4].map((n) => ({ question: String(n), answer: "a" })),
});

const db = new PGlite();
for (const file of ["0002_intents.sql", "0003_filters.sql", "0006_profile.sql"]) {
  await db.exec(readFileSync(new URL(`../migrations/${file}`, import.meta.url), "utf8"));
}
await db.exec(`insert into passes (user_id, passed_id) values ('sample-jordan', 'sample-casey')`);
const visible = (
  await db.query(`
    select p.user_id from profiles p
    where p.user_id <> 'sample-jordan'
      and not exists (select 1 from passes s where s.user_id = 'sample-jordan' and s.passed_id = p.user_id)
  `)
).rows.map((row) => row.user_id);
const publicCols = (await db.query(`select column_name from information_schema.columns where table_name = 'profiles' and column_name = 'bio'`)).rows;
const report = { tooLong: tooLong.ok, ok: ok.ok, four: four.error, visible, bioColumn: publicCols.length };
console.log(JSON.stringify(report, null, 2));
if (tooLong.ok || !ok.ok || four.error !== "prompts" || visible.includes("sample-casey") || publicCols.length !== 1) process.exit(1);
