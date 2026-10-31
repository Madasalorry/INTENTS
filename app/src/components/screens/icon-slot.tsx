import { createContext, useContext, type ReactNode } from "react";

/** Every place a screen can show an icon. Outside the playground none are shown. */
export const ICON_SLOTS = [
  "tab.discover",
  "tab.inbox",
  "tab.chat",
  "tab.you",
  "bullet",
  "location",
  "intent",
  "interest",
  "like",
  "back",
  "send",
  "safety",
] as const;

export type IconSlotId = (typeof ICON_SLOTS)[number];
export type IconRenderer = (slot: IconSlotId) => ReactNode;

const IconContext = createContext<IconRenderer>(() => null);

export function IconProvider({ render, children }: { render: IconRenderer; children: ReactNode }) {
  return <IconContext.Provider value={render}>{children}</IconContext.Provider>;
}

/** An icon for `slot`, or nothing when no icon set is active (the live app). */
export function IconSlot({ slot }: { slot: IconSlotId }) {
  const render = useContext(IconContext);
  const icon = render(slot);
  if (!icon) return null;
  return (
    <span aria-hidden="true" data-icon-slot={slot} className="inline-flex shrink-0 items-center">
      {icon}
    </span>
  );
}
