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

export function compatibility(viewer: ScorePerson, other: ScorePerson, now = new Date()) {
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

  return clamp(Math.round(distance + age + intent + activity), 0, 100);
}

export function inboxKey(score: number, level: InterestLevel) {
  return score + LEVEL_BOOST[level];
}

/**
 * Tie-break for equal scores (docs/14): the most recent time first. Compares moments, not text.
 * The database returns timestamps as Date objects, and `String(date)` begins with the weekday name,
 * so comparing that text sorts alphabetically ("Wed" before "Sun"), not by time.
 */
export function newestFirst(a: string | Date, b: string | Date) {
  return new Date(b).getTime() - new Date(a).getTime();
}
