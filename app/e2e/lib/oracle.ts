/**
 * An independent re-statement of who Discover shows and in what order, written from the locked
 * rules (CLAUDE.md, docs/13, docs/14), not by calling the app's code. Compares against what the
 * browser actually displays.
 */
import { q } from "./db.ts";

const SPECTRUM = ["relationship", "dating", "drinks", "explore", "nsa"];
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function intentOverlap(a: string, b: string) {
  if (a === b) return 20;
  if (a === "not_sure" || b === "not_sure") return 10;
  const d = Math.abs(SPECTRUM.indexOf(a) - SPECTRUM.indexOf(b));
  return d === 1 ? 14 : d === 2 ? 7 : 0;
}
const inWindow = (deal: string, intent: string) =>
  deal === "not_sure" || intent === "not_sure" || deal === intent || Math.abs(SPECTRUM.indexOf(deal) - SPECTRUM.indexOf(intent)) === 1;
const intentOk = (vi: string, vd: string | null, oi: string, od: string | null) => !(vd && !inWindow(vd, oi)) && !(od && !inWindow(od, vi));
const showMeFits = (showMe: string, gender: string | null) => showMe === "everyone" || (!!gender && ({ men: "man", women: "woman", non_binary: "non_binary" } as Record<string, string>)[showMe] === gender);

function haversine(a: [number, number], b: [number, number]) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(r(b[0] - a[0]) / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(r(b[1] - a[1]) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}

/** Compatibility score per docs/14: distance 0-40, age 0-30, intent 0-20, activity 0-10. */
export function score(viewer: any, other: any, distKm: number, now = new Date()) {
  const dist = viewer.max_distance_km <= 0 ? 0 : clamp(40 * (1 - distKm / viewer.max_distance_km), 0, 40);
  const mid = (viewer.age_min + viewer.age_max) / 2;
  const half = (viewer.age_max - viewer.age_min) / 2;
  const age = half <= 0 ? (other.age === mid ? 30 : 0) : clamp(30 * (1 - Math.abs(other.age - mid) / half), 0, 30);
  const days = (now.getTime() - new Date(other.last_active_at ?? other.updated_at).getTime()) / 86_400_000;
  const activity = days <= 1 ? 10 : days <= 3 ? 6 : days <= 7 ? 3 : 0;
  return clamp(Math.round(dist + age + intentOverlap(viewer.intent, other.intent) + activity), 0, 100);
}

export type Expected = {
  /** Profiles Discover should show, in order. */
  list: { id: string; name: string; score: number }[];
  /** Every other profile counted once under the first rule that hides it, as profiles_filtered_out does. */
  filtered: { photo: number; age: number; distance: number; intent: number; gender: number; other: number };
  totalOthers: number;
};

export async function expectedDiscover(viewerId: string): Promise<Expected> {
  const me = (await q(`select * from profiles where user_id=$1`, [viewerId]))[0]!;
  const others = await q(`select * from profiles where user_id <> $1`, [viewerId]);
  const rel = async (sql: string) => new Set((await q(sql, [viewerId])).map((r) => String(r.x)));
  const outgoing = await rel(`select recipient_id x from interests where sender_id=$1 and status='pending'`);
  const incoming = await rel(`select sender_id x from interests where recipient_id=$1 and status='pending'`);
  const dismissed = await rel(`select case when sender_id=$1 then recipient_id else sender_id end x from interests where status='dismissed' and (sender_id=$1 or recipient_id=$1)`);
  const blocked = await rel(`select case when blocker_id=$1 then blocked_id else blocker_id end x from blocks where blocker_id=$1 or blocked_id=$1`);
  const matched = await rel(`select case when user_a_id=$1 then user_b_id else user_a_id end x from matches where user_a_id=$1 or user_b_id=$1`);
  const passed = await rel(`select passed_id x from passes where user_id=$1`);
  const reported = await rel(`select reported_id x from reports where reporter_id=$1`);
  const hasCoords = (p: any) => p.latitude != null && p.longitude != null;
  const now = new Date();
  const list: Expected["list"] = [];
  const f = { photo: 0, age: 0, distance: 0, intent: 0, gender: 0, other: 0 };
  const sortKeys = new Map<string, number>();
  for (const p of others) {
    const photoOk = (p.photos?.length ?? 0) >= 1 && String(p.city).trim().length > 0 && (me.photos?.length ?? 0) >= 1 && String(me.city).trim().length > 0;
    const ageOk = p.age >= me.age_min && p.age <= me.age_max && me.age >= p.age_min && me.age <= p.age_max;
    const dMeP = hasCoords(me) && hasCoords(p) ? haversine([me.latitude, me.longitude], [p.latitude, p.longitude]) : p.distance_km;
    const dPMe = hasCoords(me) && hasCoords(p) ? dMeP : me.distance_km;
    const distOk = dMeP <= me.max_distance_km && dPMe <= p.max_distance_km;
    const intentFine = intentOk(me.intent, me.intent_dealbreaker, p.intent, p.intent_dealbreaker);
    const genderFine = showMeFits(me.show_me, p.gender) && showMeFits(p.show_me, me.gender);
    const hidden = outgoing.has(p.user_id) || incoming.has(p.user_id) || dismissed.has(p.user_id) || blocked.has(p.user_id) || matched.has(p.user_id) || passed.has(p.user_id) || reported.has(p.user_id);
    if (!photoOk) f.photo += 1;
    else if (!ageOk) f.age += 1;
    else if (!distOk) f.distance += 1;
    else if (!intentFine) f.intent += 1;
    else if (!genderFine) f.gender += 1;
    else if (hidden) f.other += 1;
    else {
      list.push({ id: p.user_id, name: p.display_name, score: score(me, p, dMeP, now) });
      sortKeys.set(p.user_id, new Date(p.updated_at).getTime());
    }
  }
  // Compatibility only; ties go to the most recently updated profile.
  list.sort((a, b) => b.score - a.score || (sortKeys.get(b.id)! - sortKeys.get(a.id)!));
  return { list, filtered: f, totalOthers: others.length };
}

/**
 * Does `names` list the expected people in compatibility order? People with exactly equal scores may
 * appear in any order here: how ties break is checked on its own, in mechanics/tie-breaks.spec.ts,
 * so a tie-break problem does not make every other Discover check fail.
 */
export function orderMatches(names: string[], expected: { name: string; score: number }[]) {
  if (names.length !== expected.length) return false;
  let at = 0;
  while (at < expected.length) {
    let end = at;
    while (end < expected.length && expected[end]!.score === expected[at]!.score) end += 1;
    const want = expected.slice(at, end).map((x) => x.name).sort();
    const got = names.slice(at, end).sort();
    if (want.join("|") !== got.join("|")) return false;
    at = end;
  }
  return true;
}

export const describeOrder = (names: string[], expected: { name: string; score: number }[]) =>
  `displayed: ${names.join(", ")}\nexpected (score): ${expected.map((x) => `${x.name} (${x.score})`).join(", ")}`;
