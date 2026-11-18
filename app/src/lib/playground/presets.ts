// Design Playground only: layout presets as CSS variables. No product logic.
import type { CSSProperties } from "react";
import type { PresetId } from "./types";

export const PRESETS: { id: PresetId; label: string; gap: string; pad: string }[] = [
  { id: "classic", label: "Classic", gap: "1rem", pad: "1rem" },
  { id: "compact", label: "Compact", gap: "0.5rem", pad: "0.75rem" },
  { id: "spacious", label: "Spacious", gap: "1.5rem", pad: "1.25rem" },
];

/** The variables the preview frame sets, so screens can read `var(--preset-gap)` and `var(--preset-pad)`. */
export function presetVars(id: PresetId): CSSProperties {
  // Classic sets nothing, so each screen keeps its own spacing exactly as before.
  if (id === "classic") return {};
  const p = PRESETS.find((x) => x.id === id) ?? PRESETS[0];
  return { "--preset-gap": p.gap, "--preset-pad": p.pad } as CSSProperties;
}
