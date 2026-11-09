// Design Playground only: Low / Medium / High colours for the intent levels, in a Radix Popover.
import { Popover } from "radix-ui";
import { usePortalContainer } from "@/components/ui";
import { usePlayground } from "@/lib/playground/store";
import type { PlaygroundState } from "@/lib/playground/types";

const TIERS: { id: keyof PlaygroundState["tierColors"]; label: string }[] = [
  { id: "low", label: "Low" },
  { id: "medium", label: "Medium" },
  { id: "high", label: "High" },
];

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/** Opens a popover with one colour input per tier, bound to the store. */
export function TierColorsButton() {
  const tierColors = usePlayground((s) => s.tierColors);
  const setTierColor = usePlayground((s) => s.setTierColor);
  const resetTierColors = usePlayground((s) => s.resetTierColors);
  const container = usePortalContainer();

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          className={`min-h-11 rounded-full border border-line px-4 text-sm font-semibold ${FOCUS}`}
        >
          Tier colours
        </button>
      </Popover.Trigger>
      <Popover.Portal container={container}>
        <Popover.Content
          sideOffset={8}
          align="start"
          collisionPadding={12}
          className="z-50 grid w-64 gap-2 rounded-xl border border-line bg-surface p-3 text-ink shadow-lg"
        >
          <p className="text-sm font-semibold">Tier colours</p>
          {TIERS.map((tier) => {
            const id = `tier-color-${tier.id}`;
            return (
              <div key={tier.id} className="flex min-h-11 items-center justify-between gap-2">
                <label htmlFor={id} className="text-sm">
                  {tier.label}
                </label>
                <input
                  id={id}
                  type="color"
                  value={tierColors[tier.id]}
                  onChange={(event) => setTierColor(tier.id, event.target.value)}
                  className={`h-11 w-16 cursor-pointer rounded-lg border border-line bg-surface p-1 ${FOCUS}`}
                />
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => resetTierColors()}
            className={`min-h-11 rounded-full border border-line px-4 text-sm font-semibold ${FOCUS}`}
          >
            Reset colours
          </button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
