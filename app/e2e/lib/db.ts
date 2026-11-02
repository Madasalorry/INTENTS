import pg from "pg";
import { databaseUrl } from "./config.mjs";

// Same parsing as src/lib/db.ts so numbers compare as numbers.
pg.types.setTypeParser(20, Number);
pg.types.setTypeParser(1082, (v: string) => v);

export type Row = Record<string, any>;
let pool: pg.Pool | null = null;

export function getPool() {
  pool ??= new pg.Pool({ connectionString: databaseUrl(), max: 4 });
  return pool;
}

export async function q<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await getPool().query(text, params)).rows as T[];
}

export async function closePool() {
  await pool?.end();
  pool = null;
}

/** The `Db` shape the app's own allocation code expects (query + transaction), on the test database. */
export function makeDb() {
  const p = getPool();
  const query = async (text: string, params: unknown[] = []) => (await p.query(text, params)).rows as Row[];
  return {
    query,
    async transaction<T>(fn: (tx: { query: typeof query }) => Promise<T>): Promise<T> {
      const client = await p.connect();
      try {
        await client.query("begin");
        const tx = { query: async (text: string, params: unknown[] = []) => (await client.query(text, params)).rows as Row[] };
        const out = await fn(tx);
        await client.query("commit");
        return out;
      } catch (error) {
        await client.query("rollback").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    },
  };
}

export const maxSeq = async () => Number((await q(`select coalesce(max(seq), 0) as m from events`))[0]!.m);

/** All events with seq above `after` that are about any of `ids` (actor, subject, sender or recipient), in exact order. */
export async function eventsSince(after: number, ids: string[]) {
  return q(
    `select * from events
     where seq > $1
       and (user_id = any($2) or subject_id = any($2)
            or props->>'sender_id' = any($2) or props->>'recipient_id' = any($2)
            or props->>'user_a_id' = any($2) or props->>'user_b_id' = any($2)
            or props->>'reporter_id' = any($2) or props->>'blocker_id' = any($2) or props->>'blocked_id' = any($2))
     order by seq`,
    [after, ids],
  );
}

export async function userIdByEmail(email: string) {
  const rows = await q(`select id from "user" where lower(email) = lower($1)`, [email]);
  return rows[0]?.id as string | undefined;
}
