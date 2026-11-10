/** Internal sort only. Never send this number to a profile screen. */

import { LEVEL_BOOST, type InterestLevel } from "./intents-allocate.ts";
import { intentOverlap } from "./intents-profile.ts";

export type ScorePerson = {
  age: number;
  distanceKm: number;
  intent: string;
  activeAt: string | Date;
  ageMin: number;
  ageMax: number;
  maxDistanceKm: number;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** The four parts of the score, in points (docs/14): distance 0–40, age 0–30, intent 0–20, activity 0–10. */
export function compatibilityParts(viewer: ScorePerson, other: ScorePerson, now = new Date()) {
  const maxDistance = viewer.maxDistanceKm;
  const distance =
    maxDistance <= 0 ? 0 : clamp(40 * (1 - other.distanceKm / maxDistance), 0, 40);

  const mid = (viewer.ageMin + viewer.ageMax) / 2;
  const half = (viewer.ageMax - viewer.ageMin) / 2;
  const age = half <= 0 ? (other.age === mid ? 30 : 0) : clamp(30 * (1 - Math.abs(other.age - mid) / half), 0, 30);

  const intent = intentOverlap(viewer.intent, other.intent);

  const activeAt = new Date(other.activeAt).getTime();
  const days = (now.getTime() - activeAt) / 86_400_000;
  const activity = days <= 1 ? 10 : days <= 3 ? 6 : days <= 7 ? 3 : 0;

  return { distance, age, intent, activity };
}

export function compatibility(viewer: ScorePerson, other: ScorePerson, now = new Date()) {
  const { distance, age, intent, activity } = compatibilityParts(viewer, other, now);
  return clamp(Math.round(distance + age + intent + activity), 0, 100);
}

export type RingParts = { distance: number; age: number; intent: number; active: number };

/**
 * The live Discover ring (owner decision 2026-11-10, docs/15 A8 revision): each part as a share of its
 * maximum, rounded to tenths so it stays indicative. Never shown as a number.
 */
export function ringParts(parts: ReturnType<typeof compatibilityParts>): RingParts {
  const tenth = (v: number, max: number) => Math.round(clamp(v / max, 0, 1) * 10) / 10;
  return {
    distance: tenth(parts.distance, 40),
    age: tenth(parts.age, 30),
    intent: tenth(parts.intent, 20),
    active: tenth(parts.activity, 10),
  };
}

export function inboxKey(score: number, level: InterestLevel) {
  return score + LEVEL_BOOST[level];
}

/**
 * Tie-break for equal scores (docs/14): the most recent time first. Compares moments, not text.
 * The database returns timestamps as Date objects, and `String(date)` begins with the weekday name,
 * so comparing that text sorts alphabetically ("Wed" before "Sun"), not by time.
 * Equal, missing or invalid times compare as equal, so the (stable) sort keeps the query's order.
 */
export function newestFirst(a: unknown, b: unknown): number {
  const ta = timeValue(a);
  const tb = timeValue(b);
  if (ta === tb) return 0;
  return tb > ta ? 1 : -1;
}

/** Milliseconds since the epoch. A missing or invalid value counts as the oldest possible. */
export function timeValue(value: unknown): number {
  if (value === null || value === undefined || value === "") return Number.NEGATIVE_INFINITY;
  const ms = value instanceof Date ? value.getTime() : new Date(String(value)).getTime();
  return Number.isNaN(ms) ? Number.NEGATIVE_INFINITY : ms;
}
