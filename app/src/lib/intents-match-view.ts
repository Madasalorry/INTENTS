/**
 * What the Chat screen is told about a match (docs/12 "Match", docs/13, docs/15 A6; owner decision
 * 2026-11-09). Each person sees only their own level, as Low / Medium / High, and never the other
 * person's. So the other person's level is not part of this view at all: the server does not even
 * select it, and nothing about it can reach the browser.
 *
 * Pure on purpose (types only), so node's test runner can load it.
 */
import type { InterestLevel } from "./intents-allocate.ts";

export type Tier = "low" | "medium" | "high";

/** Low = Interested, Medium = Highly interested, High = Strong interest. */
export const LEVEL_TIER: Record<InterestLevel, Tier> = {
  standard: "low",
  high: "medium",
  strong: "high",
};

/** The columns the match list reads. There is deliberately no column for the other person's level. */
export type MatchRow = {
  id: string;
  other_id: string;
  display_name: string;
  /** The other person's first photo, for the match header (redesign, 2026-11-10). */
  photo?: string | null;
  my_level: InterestLevel;
};

export type MatchItem = {
  id: string;
  other_id: string;
  display_name: string;
  photo: string | null;
  my_tier: Tier;
};

export function matchItem(row: MatchRow): MatchItem {
  return {
    id: row.id,
    other_id: row.other_id,
    display_name: row.display_name,
    photo: typeof row.photo === "string" ? row.photo : null,
    my_tier: LEVEL_TIER[row.my_level],
  };
}
