import { ICON_SLOTS } from "@/components/screens";
import { ICON_SETS } from "@/lib/playground/icon-sets";
import { usePlayground } from "@/lib/playground/store";
import { SegmentedControl } from "../controls";
import { IconStrip } from "./icons/icon-strip";
import { SlotRow } from "./icons/slot-row";

const SET_LABELS: Record<string, string> = { none: "None" };

/** Icon set switcher, a live strip of every slot, and per-slot overrides. */
export function IconPanel() {
  const setId = usePlayground((s) => s.icons.setId);
  const overrides = usePlayground((s) => s.icons.overrides);
  const setIconSet = usePlayground((s) => s.setIconSet);
  const setIconOverride = usePlayground((s) => s.setIconOverride);
  const overridden = ICON_SLOTS.filter((slot) => overrides[slot]);

  return (
    <div className="grid gap-3">
      <SegmentedControl
        label="Icon set"
        value={setId}
        options={ICON_SETS.map((set) => ({ value: set.id, label: SET_LABELS[set.id] ?? set.name }))}
        onChange={setIconSet}
      />
      <IconStrip />
      <p className="rounded-lg border border-line bg-bg p-3 text-xs text-muted">
        Interest and intent icons are restricted by the no-bid rules (A6): badges are words, never
        medals. Only calm shapes are offered there: no stars, flames, crowns, trophies, medals,
        gauges, bars or gold, silver and bronze.
      </p>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold">Each place</h3>
        <button
          type="button"
          disabled={overridden.length === 0}
          onClick={() => overridden.forEach((slot) => setIconOverride(slot, null))}
          className="min-h-11 rounded-full px-3 text-xs text-muted hover:bg-bg disabled:opacity-40"
        >
          Reset all to set default
        </button>
      </div>
      <ul className="grid gap-1.5">
        {ICON_SLOTS.map((slot) => (
          <SlotRow key={slot} slot={slot} />
        ))}
      </ul>
    </div>
  );
}
