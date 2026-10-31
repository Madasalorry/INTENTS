import { ICON_SLOTS } from "@/components/screens";
import { SLOT_LABELS, getIconSet } from "@/lib/playground/icon-sets";
import { usePlayground } from "@/lib/playground/store";

/** A live strip showing every slot of the active set (with overrides), for a quick look. */
export function IconStrip() {
  const setId = usePlayground((s) => s.icons.setId);
  const overrides = usePlayground((s) => s.icons.overrides);
  const size = usePlayground((s) => s.icons.size);
  const strokeWidth = usePlayground((s) => s.icons.strokeWidth);
  const set = getIconSet(setId);

  if (set.id === "none") {
    return (
      <p className="rounded-[var(--radius-md,1rem)] border border-line bg-bg p-3 text-sm text-muted">
        No icons are shown, as in the live app. Pick Lucide, Emoji or Text to preview them.
      </p>
    );
  }

  return (
    <ul
      aria-label={`Preview of the ${set.name} set`}
      className="grid grid-cols-3 gap-1.5"
      data-testid="icon-strip"
    >
      {ICON_SLOTS.map((slot) => (
        <li
          key={slot}
          className="flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-lg border border-line bg-bg px-1 py-1.5 text-center"
        >
          <span className="flex h-6 items-center text-lg text-ink" data-strip-slot={slot}>
            {set.render(slot, overrides[slot], { size, strokeWidth })}
          </span>
          <span className="text-[11px] leading-tight text-muted">{SLOT_LABELS[slot]}</span>
        </li>
      ))}
    </ul>
  );
}
