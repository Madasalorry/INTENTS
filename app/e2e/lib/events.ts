import { expect } from "@playwright/test";
import { q, type Row } from "./db.ts";

export const ms = (v: unknown) => new Date(String(v)).getTime();

export class Events {
  constructor(readonly rows: Row[]) {}
  static async since(after: number, ids: string[]) {
    const { eventsSince } = await import("./db.ts");
    return new Events(await eventsSince(after, ids));
  }
  named(name: string, where: (e: Row) => boolean = () => true) {
    return this.rows.filter((e) => e.name === name && where(e));
  }
  /** Exactly one event of this name that matches; fails with a clear message otherwise. */
  one(name: string, where: (e: Row) => boolean = () => true, label = name) {
    const found = this.named(name, where);
    expect.soft(found.length, `${label}: expected exactly one "${name}" event, found ${found.length}`).toBe(1);
    return found[0] as Row;
  }
  none(name: string, where: (e: Row) => boolean = () => true, label = name) {
    expect.soft(this.named(name, where).length, `${label}: expected no "${name}" event`).toBe(0);
  }
  count(name: string, where: (e: Row) => boolean = () => true) {
    return this.named(name, where).length;
  }
}

export async function account(userId: string) {
  const r = (await q(`select balance, daily_spend, day_key from token_accounts where user_id = $1`, [userId]))[0];
  return r ? { balance: Number(r.balance), daily_spend: Number(r.daily_spend), day_key: String(r.day_key) } : undefined;
}

export async function interestRow(id: string) {
  return (await q(`select * from interests where id = $1`, [id]))[0];
}

/** Every event row for a set of interest ids, in order. */
export async function eventsForInterests(ids: string[]) {
  return new Events(
    await q(
      `select * from events
       where props->>'interest_id' = any($1) or props->>'original_interest_id' = any($1)
       order by seq`,
      [ids],
    ),
  );
}
