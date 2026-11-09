import type { ReactNode } from "react";
import { PortalContainer } from "./portal-context";

export function UiPortalProvider({
  container,
  children,
}: {
  container: HTMLElement | null;
  children: ReactNode;
}) {
  return <PortalContainer.Provider value={container}>{children}</PortalContainer.Provider>;
}
