/**
 * Experimental post-match engagement ring.
 * Pure functions only — no DB, no side effects.
 * Surfaces nothing before a mutual match.
 */

import { compatibility, type ScorePerson } from "./intents-score.ts";
import { LEVEL_COST, type InterestLevel } from "./intents-allocate.ts";

export type DepthSignals = {
  photosViewed: number;
  scrolledToBottom: boolean;
  returnVisits: number;
  timeOnProfileSec: number;
};

export type EngagementRing = {
  strength: number; // 0–1, used as ring intensity
  compatPart: number;
  depthPart: number;
  levelPart: number;
};

const COMPAT_WEIGHT = 0.4;
const DEPTH_WEIGHT = 0.35;
const LEVEL_WEIGHT = 0.25;

function clamp01(v: number) {
  return Math.min(1, Math.max(0, v));
}

/** Normalise depth signals to 0–1. */
export function depthScore(d: DepthSignals): number {
  const photos = clamp01(d.photosViewed / 5);
  const scroll = d.scrolledToBottom ? 1 : 0;
  const returns = clamp01(d.returnVisits / 3);
  const time = clamp01(d.timeOnProfileSec / 120);
  return (photos * 0.3 + scroll * 0.2 + returns * 0.3 + time * 0.2);
}

/** Level cost normalised to 0–1 (1 = strong at cost 5). */
function levelScore(level: InterestLevel): number {
  return LEVEL_COST[level] / 5;
}

/**
 * Compute engagement ring for a matched pair.
 * Called only after mutual match — caller must enforce that.
 */
export function engagementRing(
  viewer: ScorePerson,
  other: ScorePerson,
  depth: DepthSignals,
  level: InterestLevel,
  now?: Date,
): EngagementRing {
  const compatNorm = clamp01(compatibility(viewer, other, now) / 100);
  const depthNorm = depthScore(depth);
  const levelNorm = levelScore(level);

  const strength =
    compatNorm * COMPAT_WEIGHT +
    depthNorm * DEPTH_WEIGHT +
    levelNorm * LEVEL_WEIGHT;

  return {
    strength: Math.round(strength * 100) / 100,
    compatPart: Math.round(compatNorm * 100) / 100,
    depthPart: Math.round(depthNorm * 100) / 100,
    levelPart: Math.round(levelNorm * 100) / 100,
  };
}
