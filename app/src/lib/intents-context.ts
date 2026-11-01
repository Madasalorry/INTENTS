/**
 * Measurement context (docs/demo/MEASUREMENT_SPEC.md): what the two people looked like when a
 * profile was shown or acted on, as coarse bands and categories. Owner analytics only.
 *
 * Privacy and rules: nothing here is shown to a user, the raw compatibility score is computed and
 * thrown away (only a three-level band is kept), and no exact age, distance or location is kept.
 * It calls `compatibility()` and `intentOverlap()` as they are; it changes no score, order or rule.
 */

import { compatibility } from "./intents-score.ts";
import { intentOverlap } from "./intents-profile.ts";

export const COMPAT_HIGH_FROM = 65;
export const COMPAT_MID_FROM = 45;

export type CompatBand = "high" | "mid" | "low";
export type IntentRelation = "same" | "one_step" | "two_steps" | "not_sure" | "far";

export function compatBand(score: number): CompatBand {
  return score >= COMPAT_HIGH_FROM ? "high" : score >= COMPAT_MID_FROM ? "mid" : "low";
}

export function ageBand(age: number): string {
  if (age < 25) return "18-24";
  if (age < 30) return "25-29";
  if (age < 35) return "30-34";
  if (age < 45) return "35-44";
  return "45+";
}

export function distanceBand(km: number): string {
  if (km < 5) return "<5";
  if (km < 15) return "5-15";
  if (km < 30) return "15-30";
  if (km < 60) return "30-60";
  return "60+";
}

/** Same steps as the score's activity input: 1, 3 and 7 days. */
export function activityBand(activeAt: string | Date, now = new Date()): string {
  const days = (now.getTime() - new Date(activeAt).getTime()) / 86_400_000;
  return days <= 1 ? "1d" : days <= 3 ? "3d" : days <= 7 ? "7d" : "older";
}

/** The locked intent categories (same 20, one step 14, two steps 7, not sure 10, farther 0). */
export function intentRelation(viewerIntent: string, otherIntent: string): IntentRelation {
  const overlap = intentOverlap(viewerIntent, otherIntent);
  return overlap === 20 ? "same" : overlap === 14 ? "one_step" : overlap === 7 ? "two_steps" : overlap === 10 ? "not_sure" : "far";
}

/** Everything needed from the database for one (viewer, candidate) pair. */
export type ContextRow = {
  // compatibility inputs (the same ones Discover and Inbox use)
  viewer_intent: string;
  intent: string;
  age: number | string;
  dist_km: number | string;
  active_at: string | Date;
  age_min: number | string;
  age_max: number | string;
  max_distance_km: number | string;
  // facts about the candidate
  updated_at?: string | Date | null;
  gender?: string | null;
  has_bio?: boolean | null;
  prompt_count?: number | string | null;
  interest_count?: number | string | null;
  photo_count?: number | string | null;
  copy_mode?: string | null;
  casual_style?: string | null;
};

/** The internal sort score for a pair, built from the same arguments Discover and Inbox pass. */
function pairScore(row: ContextRow, now: Date): number {
  return compatibility(
    {
      age: 0,
      distanceKm: 0,
      intent: row.viewer_intent,
      activeAt: row.active_at,
      ageMin: Number(row.age_min),
      ageMax: Number(row.age_max),
      maxDistanceKm: Number(row.max_distance_km),
    },
    {
      age: Number(row.age),
      distanceKm: Number(row.dist_km),
      intent: row.intent,
      activeAt: row.active_at,
      ageMin: 0,
      ageMax: 0,
      maxDistanceKm: 0,
    },
    now,
  );
}

const num = (value: unknown) => (value == null ? 0 : Number(value));

/** Profile content version: when the candidate last edited it (seconds). Demo ids are re-used. */
export function profileVersion(updatedAt: string | Date | null | undefined): string | null {
  if (!updatedAt) return null;
  const time = new Date(updatedAt).getTime();
  return Number.isNaN(time) ? null : new Date(time).toISOString().slice(0, 19) + "Z";
}

/**
 * The context recorded on exposure and send events. Bands and categories only. Keys with no value
 * are left out.
 */
export function exposureContext(row: ContextRow, now = new Date()) {
  const out: Record<string, string | number | boolean> = {
    viewer_intent: row.viewer_intent,
    candidate_intent: row.intent,
    intent_relation: intentRelation(row.viewer_intent, row.intent),
    candidate_age_band: ageBand(Number(row.age)),
    distance_band: distanceBand(Number(row.dist_km)),
    activity_band: activityBand(row.active_at, now),
    compat_band: compatBand(pairScore(row, now)),
  };
  if (row.gender) out.candidate_gender = row.gender;
  if (row.has_bio != null) out.has_bio = Boolean(row.has_bio);
  if (row.prompt_count != null) out.prompt_count = num(row.prompt_count);
  if (row.interest_count != null) out.interest_count = num(row.interest_count);
  if (row.photo_count != null) out.photo_count = num(row.photo_count);
  if (row.casual_style) out.casual_style = row.casual_style;
  const version = profileVersion(row.updated_at);
  if (version) out.profile_version = version;
  return out;
}

export const MAX_LIST_ITEMS = 100;

/**
 * Per-item context for a list event: the viewer's intent is stored once on the event, each item
 * carries the candidate's id, position and context. Capped so one event stays small.
 */
export function listItems(rows: (ContextRow & { id: string })[], now = new Date()) {
  return rows.slice(0, MAX_LIST_ITEMS).map((row, index) => {
    const { viewer_intent: _viewer, ...rest } = exposureContext(row, now);
    return { id: row.id, position: index + 1, ...rest };
  });
}
