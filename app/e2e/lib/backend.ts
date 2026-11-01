import { makeDb, q } from "./db.ts";

let n = 0;
export const uid = (label: string) => `e2e-bk-${label}-${Date.now().toString(36)}${++n}`;
export const today = (now = new Date()) => now.toISOString().slice(0, 10);

/** A bare profile and token account straight in the test database, for tests that call the allocation code directly. */
export async function mkUser(label: string, o: { balance?: number; spend?: number; day?: string } = {}) {
  const id = uid(label);
  await q(`insert into profiles (user_id, display_name, age, city, intent) values ($1, $1, 30, 'London', 'dating')`, [id]);
  await q(`insert into token_accounts (user_id, balance, daily_spend, day_key) values ($1,$2,$3,$4)`, [id, o.balance ?? 10, o.spend ?? 0, o.day ?? today()]);
  return id;
}

export const db = () => makeDb();
export async function acct(id: string) {
  const r = (await q(`select balance, daily_spend, day_key from token_accounts where user_id=$1`, [id]))[0]!;
  return { balance: Number(r.balance), daily_spend: Number(r.daily_spend), day_key: String(r.day_key) };
}
