import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const db = new PGlite();
await db.exec(readFileSync(new URL("../migrations/0002_intents.sql", import.meta.url), "utf8"));
await db.exec(`
  insert into matches (id, user_a_id, user_b_id, level_a, level_b)
  values ('m', 'a', 'b', 'strong', 'standard');
`);
const side = async (viewer) =>
  (
    await db.query(
      `select
        case when user_a_id = $1 then level_a else level_b end as my_level,
        case when user_a_id = $1 then level_b else level_a end as their_level
       from matches where id = 'm'`,
      [viewer],
    )
  ).rows[0];
const a = await side("a");
const b = await side("b");
const report = { a, b };
console.log(JSON.stringify(report, null, 2));
if (a.my_level !== "strong" || a.their_level !== "standard" || b.my_level !== "standard" || b.their_level !== "strong") {
  process.exit(1);
}
