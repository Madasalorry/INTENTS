// Shared by the 7-day bar graphs (You "Recent activity").
const DAY_KEYS = ["daySun", "dayMon", "dayTue", "dayWed", "dayThu", "dayFri", "daySat"] as const;

/** The newest 7 values (oldest first, today last), padded with zeros on the left when fewer arrive. */
export function lastSevenDays(values: number[]): number[] {
  const tail = values.slice(-7);
  return [...Array<number>(7 - tail.length).fill(0), ...tail];
}

/** Short UTC weekday for bar i of 7 (i = 6 is today). */
export function dayKey(i: number, now = new Date()): (typeof DAY_KEYS)[number] {
  const d = new Date(now);
  d.setUTCDate(d.getUTCDate() - (6 - i));
  return DAY_KEYS[d.getUTCDay()];
}
