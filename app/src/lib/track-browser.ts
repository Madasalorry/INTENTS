/** Browser helpers for first-party events (see intents-track.ts for what is allowed). */
import { trackClient } from "./track.functions";
import { MAX_DWELL_MS, deviceClass, type ClientEventName, type ExitReason } from "./intents-track";

/** Fire and forget: tracking must never slow down or break the screen. */
export function trackEvent(name: ClientEventName, props: Record<string, unknown> = {}) {
  void trackClient({ data: { name, props } }).catch(() => undefined);
}

/** Like trackEvent, but waits (briefly) so the event is sent before the page is left. */
export async function trackEventNow(name: ClientEventName, props: Record<string, unknown> = {}, waitMs = 500) {
  await Promise.race([
    trackClient({ data: { name, props } }).catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, waitMs)),
  ]);
}

// How a profile view ended is decided by whatever the person pressed, before the view is torn
// down. The pressed control sets it; the view reads it (once) when it goes.
let pendingExit: ExitReason = "other";
export function setExit(reason: ExitReason) {
  pendingExit = reason;
}
export function takeExit(): ExitReason {
  const reason = pendingExit;
  pendingExit = "other";
  return reason;
}

/** Time the page was visible since this was started. Hidden-tab time does not count. */
export function startDwell() {
  let visibleSince = typeof document === "undefined" || document.visibilityState === "visible" ? Date.now() : null;
  let total = 0;
  const onChange = () => {
    if (document.visibilityState === "visible") {
      visibleSince = Date.now();
    } else if (visibleSince !== null) {
      total += Date.now() - visibleSince;
      visibleSince = null;
    }
  };
  if (typeof document !== "undefined") document.addEventListener("visibilitychange", onChange);
  return {
    stop() {
      if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onChange);
      if (visibleSince !== null) total += Date.now() - visibleSince;
      visibleSince = null;
      return Math.min(MAX_DWELL_MS, Math.max(0, Math.round(total)));
    },
  };
}

export function currentDeviceClass() {
  return deviceClass(typeof window === "undefined" ? 1024 : window.innerWidth);
}
