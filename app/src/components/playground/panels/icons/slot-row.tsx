import { useState } from "react";
import type { IconSlotId } from "@/components/screens";
import { SLOT_LABELS, getIconSet, iconChoicesFor } from "@/lib/playground/icon-sets";
import { usePlayground } from "@/lib/playground/store";

const RESTRICTED: IconSlotId[] = ["interest", "intent", "like"];

/** One slot: its label, the icon in use, and a compact picker of curated choices. */
export function SlotRow({ slot }: { slot: IconSlotId }) {
  const setId = usePlayground((s) => s.icons.setId);
  const override = usePlayground((s) => s.icons.overrides[slot]);
  const size = usePlayground((s) => s.icons.size);
  const strokeWidth = usePlayground((s) => s.icons.strokeWidth);
  const style = { size, strokeWidth };
  const setIconOverride = usePlayground((s) => s.setIconOverride);
  const [open, setOpen] = useState(false);

  const set = getIconSet(setId);
  const choices = iconChoicesFor(slot);
  const current = choices.find((choice) => choice.id === override) ?? choices[0];
  const off = set.id === "none";
  const panelId = `icon-picker-${slot}`;

  return (
    <li className="rounded-lg border border-line bg-surface">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 w-full items-center gap-3 px-3 text-left"
      >
        <span
          className="flex w-7 shrink-0 items-center justify-center text-lg text-ink"
          aria-hidden="true"
        >
          {off ? <span className="text-muted">–</span> : current.render(setId, style)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{SLOT_LABELS[slot]}</span>
          <span className="block text-xs text-muted">
            {current.label}
            {override ? " (your choice)" : " (set default)"}
          </span>
        </span>
        <span aria-hidden="true" className="text-muted">
          {open ? "–" : "+"}
        </span>
      </button>
      {open && (
        <div id={panelId} className="grid gap-2 border-t border-line px-3 py-2">
          {RESTRICTED.includes(slot) && (
            <p className="text-xs text-muted">
              {slot === "like"
                ? "Shown beside the three level words. Kept plain and the same on every level."
                : "Limited by the no-bid rules: calm shapes only, nothing that reads as a score."}
            </p>
          )}
          <div
            role="radiogroup"
            aria-label={`${SLOT_LABELS[slot]} icon`}
            className="flex flex-wrap gap-1"
          >
            {choices.map((choice) => {
              const selected = choice.id === current.id;
              return (
                <button
                  key={choice.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={choice.label}
                  title={choice.label}
                  disabled={off}
                  data-choice={choice.id}
                  onClick={() => setIconOverride(slot, choice.id)}
                  className={`flex h-11 min-w-11 items-center justify-center rounded-lg border border-line text-lg disabled:opacity-40 ${
                    selected ? "bg-ink text-bg" : "bg-bg text-ink"
                  }`}
                >
                  {choice.render(setId, style)}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setIconOverride(slot, null)}
            disabled={!override}
            className="min-h-11 justify-self-start rounded-full border border-line px-3 text-sm disabled:opacity-40"
          >
            Use set default
          </button>
        </div>
      )}
    </li>
  );
}
