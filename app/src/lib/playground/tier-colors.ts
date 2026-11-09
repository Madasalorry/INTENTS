// Design Playground only: maps the tier colours (Low / Medium / High) to CSS variables on the
// preview. Pure code, so the node test can load it directly.
import type { CSSProperties } from "react";
import type { PlaygroundState } from "./types";

export type TierColors = PlaygroundState["tierColors"];

/** The CSS variables the preview reads: --tier-low, --tier-medium, --tier-high. */
export function tierColorVars(tierColors: TierColors): CSSProperties {
  return {
    "--tier-low": tierColors.low,
    "--tier-medium": tierColors.medium,
    "--tier-high": tierColors.high,
  } as CSSProperties;
}
