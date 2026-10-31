import { ICON_SETS } from "@/lib/playground/icon-sets";
import { usePlayground } from "@/lib/playground/store";
import { SegmentedControl } from "../controls";

/**
 * ICON AGENT owns this file and lib/playground/icon-sets.tsx. Starter: set switcher.
 * Add the Lucide, Emoji and Text sets, per-slot overrides (bullets, tabs, like, interest,
 * location, intent, back, send, safety) and a preview of each choice.
 */
export function IconPanel() {
  const setId = usePlayground((s) => s.icons.setId);
  const setIconSet = usePlayground((s) => s.setIconSet);
  return (
    <SegmentedControl label="Icon set" value={setId} options={ICON_SETS.map((set) => ({ value: set.id, label: set.name }))} onChange={setIconSet} />
  );
}
