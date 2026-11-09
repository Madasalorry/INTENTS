import { Tabs as RadixTabs } from "radix-ui";
import type { ReactNode } from "react";
import { S } from "@/components/screens/style";

export type TabItem<V extends string> = { value: V; label: ReactNode; content: ReactNode };

/**
 * Switch between views on one screen (Radix Tabs), for example Edit / Preview on You. Same
 * pill look as today (`S.tab`, `S.tabOn`, `S.tabOff`). Arrow keys move between tabs. A tab
 * shrinks to 98% while pressed and eases between its two looks (`motion-press`, the Motion
 * settings, off under reduced motion).
 *
 * Not for the bottom bar: that is navigation between screens, not tabs. No counts, dots or
 * "new" markers on tabs (docs/15 A1, A5). Labels come in as props.
 */
export function Tabs<V extends string>({
  label,
  value,
  onValueChange,
  items,
}: {
  /** Optional name for the tab row (screen readers). Only from `t("key")`; leave it out if none exists. */
  label?: string;
  value: V;
  onValueChange: (value: V) => void;
  items: TabItem<V>[];
}) {
  return (
    <RadixTabs.Root
      value={value}
      onValueChange={(next) => onValueChange(next as V)}
      className="space-y-4"
    >
      <RadixTabs.List aria-label={label} className="flex gap-[var(--space-sm,0.5rem)]">
        {items.map((item) => (
          <RadixTabs.Trigger
            key={item.value}
            value={item.value}
            className={`${S.tab} ${S.tabOff} data-[state=active]:bg-ink data-[state=active]:text-bg motion-press`}
          >
            {item.label}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {items.map((item) => (
        <RadixTabs.Content key={item.value} value={item.value} className="focus:outline-none">
          {item.content}
        </RadixTabs.Content>
      ))}
    </RadixTabs.Root>
  );
}
