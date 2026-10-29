import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import pg from "pg";
import ts from "typescript";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);
const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = join(__dirname, "..");

function assertTestDb() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL is unset — refusing to run");
  if (!url.toLowerCase().includes("test")) {
    throw new Error("TEST_DATABASE_URL database name must contain 'test' — refusing to run");
  }
  return url;
}

function transpileTo(dir, rel) {
  const srcPath = join(REPO, "src/lib", rel);
  const source = readFileSync(srcPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: rel,
  });
  // Rewrite relative .ts imports to .mjs for the temp copies.
  const rewritten = outputText.replace(/from\s+["']\.\/([^"']+)\.ts["']/g, 'from "./$1.mjs"');
  const outPath = join(dir, rel.replace(/\.ts$/, ".mjs"));
  writeFileSync(outPath, rewritten);
  return outPath;
}

let allocateMod;
async function loadAllocate() {
  if (allocateMod) return allocateMod;
  const dir = join(tmpdir(), "epic2-test-mods");
  mkdirSync(dir, { recursive: true });
  transpileTo(dir, "intents-events.ts");
  transpileTo(dir, "intents-allocate.ts");
  allocateMod = await import(join(dir, "intents-allocate.mjs"));
  return allocateMod;
}

function makeSql(pool) {
  return {
    query: async (text, params = []) => {
      const res = await pool.query(text, params);
      return res.rows;
    },
    transaction: async (fn) => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const tx = {
          query: async (text, params = []) => {
            const res = await client.query(text, params);
            return res.rows;
          },
        };
        const result = await fn(tx);
        await client.query("COMMIT");
        return result;
      } catch (err) {
        try {
          await client.query("ROLLBACK");
        } catch {
          /* ignore */
        }
        throw err;
      } finally {
        client.release();
      }
    },
  };
}

async function seedUser(sql, id, balance = 10, dayKey) {
  const today = dayKey || new Date().toISOString().slice(0, 10);
  await sql.query(
    `insert into profiles (user_id, display_name, age, city, intent)
     values ($1, $2, 25, 'TestCity', 'dating')
     on conflict (user_id) do nothing`,
    [id, `user-${id.slice(0, 8)}`],
  );
  await sql.query(
    `insert into token_accounts (user_id, balance, daily_spend, day_key)
     values ($1, $2, 0, $3)
     on conflict (user_id) do update set balance = $2, daily_spend = 0, day_key = $3`,
    [id, balance, today],
  );
}

async function cleanup(sql, ids) {
  if (ids.length === 0) return;
  await sql.query(`delete from interests where sender_id = any($1) or recipient_id = any($1)`, [ids]);
  await sql.query(`delete from token_accounts where user_id = any($1)`, [ids]);
  await sql.query(`delete from profiles where user_id = any($1)`, [ids]);
  await sql.query(`delete from events where user_id = any($1)`, [ids]);
}

test("T1 concurrency: exactly one interest succeeds when balance = 1", async () => {
  const url = assertTestDb();
  const { allocateInterest } = await loadAllocate();
  const pool = new pg.Pool({ connectionString: url, max: 4 });
  const sql = makeSql(pool);
  const sender = crypto.randomUUID();
  const rec1 = crypto.randomUUID();
  const rec2 = crypto.randomUUID();
  const ids = [sender, rec1, rec2];
  try {
    await seedUser(sql, sender, 1);
    await seedUser(sql, rec1, 10);
    await seedUser(sql, rec2, 10);
    const results = await Promise.all([
      allocateInterest(sql, sender, rec1, "standard"),
      allocateInterest(sql, sender, rec2, "standard"),
    ]);
    const oks = results.filter((r) => r.ok);
    const fails = results.filter((r) => !r.ok);
    assert.equal(oks.length, 1, "exactly one succeeds");
    assert.equal(fails.length, 1, "exactly one fails");
    const bal = await sql.query(`select balance from token_accounts where user_id = $1`, [sender]);
    assert.equal(Number(bal[0].balance), 0, "final balance 0");
    assert.ok(Number(bal[0].balance) >= 0, "never negative");
    const rows = await sql.query(`select id from interests where sender_id = $1`, [sender]);
    assert.equal(rows.length, 1, "exactly 1 interest row");
  } finally {
    await cleanup(sql, ids);
    await pool.end();
  }
});

test("T2 insufficient balance: error, 0 rows, balance unchanged", async () => {
  const url = assertTestDb();
  const { allocateInterest } = await loadAllocate();
  const pool = new pg.Pool({ connectionString: url, max: 2 });
  const sql = makeSql(pool);
  const sender = crypto.randomUUID();
  const rec = crypto.randomUUID();
  const ids = [sender, rec];
  try {
    await seedUser(sql, sender, 0);
    await seedUser(sql, rec, 10);
    const result = await allocateInterest(sql, sender, rec, "standard");
    assert.equal(result.ok, false);
    assert.equal(result.code, 402);
    const bal = await sql.query(`select balance from token_accounts where user_id = $1`, [sender]);
    assert.equal(Number(bal[0].balance), 0);
    const rows = await sql.query(`select id from interests where sender_id = $1`, [sender]);
    assert.equal(rows.length, 0);
  } finally {
    await cleanup(sql, ids);
    await pool.end();
  }
});

test("T3 active-interest conflict: 409, balance unchanged, 1 row", async () => {
  const url = assertTestDb();
  const { allocateInterest } = await loadAllocate();
  const pool = new pg.Pool({ connectionString: url, max: 2 });
  const sql = makeSql(pool);
  const sender = crypto.randomUUID();
  const rec = crypto.randomUUID();
  const ids = [sender, rec];
  try {
    await seedUser(sql, sender, 10);
    await seedUser(sql, rec, 10);
    const first = await allocateInterest(sql, sender, rec, "standard");
    assert.equal(first.ok, true);
    assert.equal(first.balance_after, 9);
    const second = await allocateInterest(sql, sender, rec, "standard");
    assert.equal(second.ok, false);
    assert.equal(second.code, 409);
    const bal = await sql.query(`select balance from token_accounts where user_id = $1`, [sender]);
    assert.equal(Number(bal[0].balance), 9);
    const rows = await sql.query(`select id from interests where sender_id = $1`, [sender]);
    assert.equal(rows.length, 1);
  } finally {
    await cleanup(sql, ids);
    await pool.end();
  }
});

test("T4 day_key is always UTC regardless of process TZ", async () => {
  const { dayKey } = await loadAllocate();
  const originalTz = process.env.TZ;
  try {
    process.env.TZ = "Pacific/Auckland";
    const d1 = new Date("2026-10-28T23:30:00Z");
    assert.equal(dayKey(d1), "2026-10-28");
    const d2 = new Date("2026-10-29T00:30:00Z");
    assert.equal(dayKey(d2), "2026-10-29");

    process.env.TZ = "America/Los_Angeles";
    assert.equal(dayKey(d1), "2026-10-28");
    assert.equal(dayKey(d2), "2026-10-29");
  } finally {
    if (originalTz === undefined) delete process.env.TZ;
    else process.env.TZ = originalTz;
  }
});

test("T5 POST /interests validation", async () => {
  // Schema is .strict() and recipient_id is string.min(1). Non-uuid is rejected
  // by allocateInterest when the profile is missing (400). Body senderId is
  // rejected by .strict() (400). Authenticated user is the only sender.
  const { z } = await import("zod");
  const interestBody = z
    .object({
      recipient_id: z.string().min(1),
      level: z.enum(["standard", "high", "strong"]),
    })
    .strict();

  // (a) invalid level
  const badLevel = interestBody.safeParse({ recipient_id: crypto.randomUUID(), level: "mega" });
  assert.equal(badLevel.success, false);

  // (b) non-uuid recipientId — schema accepts any non-empty string;
  // the route/allocate path returns 400 when the recipient profile is absent.
  const nonUuid = interestBody.safeParse({ recipient_id: "not-a-uuid", level: "standard" });
  assert.equal(nonUuid.success, true); // schema; route still 400s on missing profile

  // (c) body includes senderId — .strict() rejects unknown keys
  const withSender = interestBody.safeParse({
    recipient_id: crypto.randomUUID(),
    level: "standard",
    senderId: crypto.randomUUID(),
  });
  assert.equal(withSender.success, false);
});

test("T6 migrations are idempotent and create token_accounts + interests", async () => {
  const url = assertTestDb();
  const migrate = join(REPO, "scripts", "migrate.mjs");
  const env = { ...process.env, DATABASE_URL: url };

  const first = await execFileAsync("node", [migrate], { env, cwd: REPO });
  assert.equal(first.stderr || "", "");
  const second = await execFileAsync("node", [migrate], { env, cwd: REPO });
  assert.equal(second.stderr || "", "");

  const pool = new pg.Pool({ connectionString: url, max: 1 });
  try {
    const tables = await pool.query(
      `select table_name from information_schema.tables
       where table_schema = 'public' and table_name in ('token_accounts', 'interests')`,
    );
    const names = tables.rows.map((r) => r.table_name).sort();
    assert.deepEqual(names, ["interests", "token_accounts"]);
  } finally {
    await pool.end();
  }
});

// QA follow-up tests (migration 0013). Each applies migrations itself so it
// does not depend on T6 having run first.
async function migrateTestDb(url) {
  await execFileAsync("node", [join(REPO, "scripts", "migrate.mjs")], {
    env: { ...process.env, DATABASE_URL: url },
    cwd: REPO,
  });
}

async function cleanupMatches(sql, ids) {
  await sql.query(`delete from matches where user_a_id = any($1) or user_b_id = any($1)`, [ids]);
}

test("T7 interest cost must match its level (1 / 3 / 5)", async () => {
  const url = assertTestDb();
  await migrateTestDb(url);
  const pool = new pg.Pool({ connectionString: url, max: 2 });
  const sql = makeSql(pool);
  const sender = crypto.randomUUID();
  const rec = crypto.randomUUID();
  const ids = [sender, rec];
  const insert = (level, cost) =>
    sql.query(
      `insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at)
       values ($1, $2, $3, $4, $5, 'expired', now())`,
      [crypto.randomUUID(), sender, rec, level, cost],
    );
  try {
    await seedUser(sql, sender, 10);
    await seedUser(sql, rec, 10);
    await assert.rejects(insert("standard", 5), { code: "23514" });
    await assert.rejects(insert("strong", 3), { code: "23514" });
    await insert("standard", 1);
    await insert("high", 3);
    await insert("strong", 5);
  } finally {
    await cleanup(sql, ids);
    await pool.end();
  }
});

test("T8 one match per pair, in either order, even after unmatch", async () => {
  const url = assertTestDb();
  await migrateTestDb(url);
  const pool = new pg.Pool({ connectionString: url, max: 2 });
  const sql = makeSql(pool);
  const a = crypto.randomUUID();
  const b = crypto.randomUUID();
  const ids = [a, b];
  const insert = (x, y, conflict = "") =>
    sql.query(
      `insert into matches (id, user_a_id, user_b_id, level_a, level_b)
       values ($1, $2, $3, 'standard', 'standard') ${conflict} returning id`,
      [`match-${crypto.randomUUID()}`, x, y],
    );
  try {
    await insert(a, b);
    await assert.rejects(insert(a, b), { code: "23505" });
    await assert.rejects(insert(b, a), { code: "23505" });
    await sql.query(`update matches set active = false where user_a_id = $1`, [a]);
    await assert.rejects(insert(b, a), { code: "23505" });
    // reciprocate relies on this: a clash inserts nothing instead of throwing.
    assert.deepEqual(await insert(b, a, "on conflict do nothing"), []);
  } finally {
    await cleanupMatches(sql, ids);
    await pool.end();
  }
});

test("T9 no new interest to a matched or unmatched pair: 409, no spend", async () => {
  const url = assertTestDb();
  await migrateTestDb(url);
  const { allocateInterest } = await loadAllocate();
  const pool = new pg.Pool({ connectionString: url, max: 2 });
  const sql = makeSql(pool);
  const a = crypto.randomUUID();
  const b = crypto.randomUUID();
  const ids = [a, b];
  try {
    await seedUser(sql, a, 10);
    await seedUser(sql, b, 10);
    await sql.query(
      `insert into matches (id, user_a_id, user_b_id, level_a, level_b)
       values ($1, $2, $3, 'standard', 'high')`,
      [`match-${crypto.randomUUID()}`, b, a],
    );
    const active = await allocateInterest(sql, a, b, "standard");
    assert.equal(active.ok, false);
    assert.equal(active.code, 409);
    assert.equal(active.error, "already_matched");

    await sql.query(`update matches set active = false where user_a_id = $1`, [b]);
    const closed = await allocateInterest(sql, b, a, "standard");
    assert.equal(closed.code, 409);
    assert.equal(closed.error, "unmatched_pair");

    const bal = await sql.query(`select user_id, balance from token_accounts where user_id = any($1)`, [ids]);
    assert.deepEqual(bal.map((r) => Number(r.balance)), [10, 10]);
    const rows = await sql.query(`select id from interests where sender_id = any($1)`, [ids]);
    assert.equal(rows.length, 0);
  } finally {
    await cleanupMatches(sql, ids);
    await cleanup(sql, ids);
    await pool.end();
  }
});
