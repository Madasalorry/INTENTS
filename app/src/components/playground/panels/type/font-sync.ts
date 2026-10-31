import { ensureFontsLoaded } from "@/lib/playground/fonts";
import { usePlayground } from "@/lib/playground/store";

let started = false;

/**
 * Keeps the Google Fonts links in step with the font tokens, whatever sidebar section is open.
 * The panel unmounts when its section is closed, so a saved design restored on page load would
 * otherwise show the fallback font until the section was opened. Runs once, in the browser.
 */
export function startFontSync(): void {
  if (started || typeof document === "undefined") return;
  started = true;
  ensureFontsLoaded(usePlayground.getState().theme.tokens);
  let last = usePlayground.getState().theme.tokens;
  usePlayground.subscribe((state) => {
    if (state.theme.tokens === last) return;
    last = state.theme.tokens;
    ensureFontsLoaded(last);
  });
}

startFontSync();
