/**
 * Demo Stage D: pure helpers for the new analytics events (docs/demo/EVENTS.md).
 * No passwords, emails, tokens or message text: ids, counts and field names only.
 */
import { genderCompatible, intentCompatible } from "./intents-profile.ts";

export type FilterReason = "photo" | "age" | "distance" | "intent" | "gender" | "other";

export type Candidate = {
  user_id: string;
  has_photo: boolean;
  age_ok: boolean;
  distance_ok: boolean;
  intent: string;
  other_deal: string | null;
  other_show_me: string;
  other_gender: string | null;
};

export type Viewer = { intent: string; deal: string | null; showMe: string; gender: string | null };

/**
 * Counts, by the first rule that hides them, the candidates Discover did not
 * show. Order: photo, age, distance, intent, gender; anything else (already
 * sent, passed, blocked, reported, dismissed, ended match) is "other".
 */
export function filteredOutCounts(candidates: Candidate[], viewer: Viewer, shownIds: Set<string>) {
  const counts: Record<FilterReason, number> = { photo: 0, age: 0, distance: 0, intent: 0, gender: 0, other: 0 };
  for (const c of candidates) {
    if (shownIds.has(c.user_id)) continue;
    if (!c.has_photo) counts.photo += 1;
    else if (!c.age_ok) counts.age += 1;
    else if (!c.distance_ok) counts.distance += 1;
    else if (!intentCompatible(viewer.intent, viewer.deal, c.intent, c.other_deal)) counts.intent += 1;
    else if (!genderCompatible(viewer.showMe, viewer.gender, c.other_show_me, c.other_gender)) counts.gender += 1;
    else counts.other += 1;
  }
  return counts;
}

/** Names of the "Who you see" fields that changed (values are not logged). */
export function changedCriteria(before: Record<string, unknown>, after: Record<string, unknown>) {
  return Object.keys(after).filter((key) => String(before[key] ?? "") !== String(after[key] ?? ""));
}

/** A short stable key for a list of ids, for de-duplicating display events. */
export function listKey(ids: string[]) {
  let hash = 0;
  for (const ch of ids.join(",")) hash = (Math.imul(hash, 31) + ch.charCodeAt(0)) | 0;
  return `${ids.length}:${(hash >>> 0).toString(36)}`;
}
