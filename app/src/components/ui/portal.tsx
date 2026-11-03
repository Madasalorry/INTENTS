import { createContext, useContext, useLayoutEffect, useRef, type ReactNode } from "react";

/**
 * Where the kit's overlays (Sheet, ConfirmDialog, the Select list) open.
 *
 * Live app: no provider, so they open over the whole page (Radix's default, `document.body`)
 * and use `fixed` positioning. Playground: the preview passes its phone screen element, so
 * they open inside the phone, pick up the design tokens set there, and use `absolute`
 * positioning so they cover that screen only.
 */
const PortalContainer = createContext<HTMLElement | null>(null);

export function UiPortalProvider({
  container,
  children,
}: {
  container: HTMLElement | null;
  children: ReactNode;
}) {
  return <PortalContainer.Provider value={container}>{children}</PortalContainer.Provider>;
}

/** The element overlays open in, or undefined for the whole page. */
export function usePortalContainer(): HTMLElement | undefined {
  return useContext(PortalContainer) ?? undefined;
}

/** `fixed` over the page, or `absolute` inside a provided container. */
export function useOverlayPosition(): "fixed" | "absolute" {
  return useContext(PortalContainer) ? "absolute" : "fixed";
}

/**
 * Bottom safe area (home indicator). The playground's phone frame sets `--ui-safe-bottom` to
 * its simulated strip; on a real phone the browser's `env()` value is used.
 */
export const SAFE_BOTTOM = "var(--ui-safe-bottom, env(safe-area-inset-bottom, 0px))";

/**
 * Focus goes back to whatever opened an overlay when it closes (keyboard and screen-reader
 * users would otherwise land at the top of the page). The kit's overlays open from app state,
 * not a Radix Trigger, so Radix can't do this itself. If the opener is gone (for example a
 * card removed by Block), Radix's default applies. Pass the result to `onCloseAutoFocus`.
 */
export function useReturnFocus(open: boolean): (event: Event) => void {
  const opener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const active = document.activeElement;
    opener.current = active instanceof HTMLElement && active !== document.body ? active : null;
  }, [open]);
  return (event: Event) => {
    const target = opener.current;
    opener.current = null;
    if (target?.isConnected) {
      event.preventDefault();
      target.focus();
    }
  };
}
