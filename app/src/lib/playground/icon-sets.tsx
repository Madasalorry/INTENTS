import type { ReactNode } from "react";
import type { IconSlotId } from "@/components/screens";

export type IconSet = {
  id: string;
  name: string;
  /** The icon for a slot, or null for none. */
  render: (slot: IconSlotId, iconId?: string) => ReactNode;
};

/**
 * Switchable icon sets. ICON AGENT: add Lucide, Emoji and Text sets, each mapping every slot
 * in ICON_SLOTS. Never use stars, flames, crowns, medals or meters on "interest" or "intent"
 * (docs/15_NO_BID_DESIGN_RULES.md, A6). "none" is the live app and must stay first.
 */
export const ICON_SETS: IconSet[] = [{ id: "none", name: "None (live)", render: () => null }];

export function getIconSet(id: string): IconSet {
  return ICON_SETS.find((set) => set.id === id) ?? ICON_SETS[0];
}
