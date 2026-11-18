// Design Playground only: layout presets in a Radix ToggleGroup, with a motion layout highlight.
import { motion, useReducedMotion } from "motion/react";
import { ToggleGroup } from "radix-ui";
import { useId } from "react";
import { PRESETS } from "@/lib/playground/presets";
import { usePlayground } from "@/lib/playground/store";
import { PRESET_IDS, type PresetId } from "@/lib/playground/types";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function PresetSwitcher() {
  const preset = usePlayground((s) => s.preset);
  const setPreset = usePlayground((s) => s.setPreset);
  const reduce = useReducedMotion();
  const group = useId();
  return (
    <ToggleGroup.Root
      type="single"
      value={preset}
      // A single group can be switched off by clicking the active item; keep one preset on.
      onValueChange={(value) => {
        if ((PRESET_IDS as readonly string[]).includes(value)) setPreset(value as PresetId);
      }}
      aria-label="Layout preset"
      className="flex gap-1 rounded-full border border-line bg-bg p-1"
    >
      {PRESETS.map((p) => (
        <ToggleGroup.Item
          key={p.id}
          value={p.id}
          className={`relative min-h-11 flex-1 rounded-full px-3 text-sm font-semibold ${FOCUS}`}
        >
          {preset === p.id && (
            <motion.span
              layoutId={`preset-${group}`}
              aria-hidden
              transition={
                reduce ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 40 }
              }
              className="absolute inset-0 rounded-full bg-accent"
            />
          )}
          <span className={`relative ${preset === p.id ? "text-accent-ink" : "text-ink"}`}>
            {p.label}
          </span>
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
