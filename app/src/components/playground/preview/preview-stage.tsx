import { DEVICES, SCREEN_IDS, type ScreenId } from "@/lib/playground/types";
import { backgroundLayerStyle, scopeStyle } from "@/lib/playground/scope";
import { snapshot, usePlayground } from "@/lib/playground/store";
import { PreviewProviders, PreviewScreen } from "./screens";

const SCREEN_LABEL: Record<ScreenId, string> = {
  landing: "Landing",
  onboarding: "Onboarding",
  discover: "Discover",
  inbox: "Inbox",
  chat: "Chat",
  you: "You",
};

/**
 * The live preview: a phone-sized frame holding the real screens, restyled by the playground
 * state on every change. PREVIEW AGENT owns this folder.
 */
export function PreviewStage() {
  const screen = usePlayground((s) => s.view.screen);
  const deviceId = usePlayground((s) => s.view.device);
  const setScreen = usePlayground((s) => s.setScreen);
  const setDevice = usePlayground((s) => s.setDevice);
  // Re-render on any state change, then read the whole state for styling.
  usePlayground((s) => s.theme);
  const state = snapshot();
  const device = DEVICES.find((d) => d.id === deviceId) ?? DEVICES[0];
  const layer = backgroundLayerStyle(state);

  return (
    <section aria-label="Preview" className="flex min-w-0 flex-col items-center gap-3">
      <div role="tablist" aria-label="Screen" className="flex flex-wrap justify-center gap-1">
        {SCREEN_IDS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={screen === id}
            onClick={() => setScreen(id)}
            className={`min-h-11 rounded-full border border-line px-4 text-sm ${screen === id ? "bg-ink text-bg" : "bg-surface"}`}
          >
            {SCREEN_LABEL[id]}
          </button>
        ))}
      </div>
      <div role="radiogroup" aria-label="Device" className="flex flex-wrap justify-center gap-1">
        {DEVICES.map((item) => (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={deviceId === item.id}
            onClick={() => setDevice(item.id)}
            className={`min-h-11 rounded-full border border-line px-3 text-xs ${deviceId === item.id ? "bg-ink text-bg" : "bg-surface"}`}
          >
            {item.label} · {item.width}×{item.height}
          </button>
        ))}
      </div>
      <div
        data-preview-frame
        className="relative overflow-hidden rounded-[2.25rem] border-[6px] border-ink shadow-xl"
        style={{ width: device.width, height: device.height, maxWidth: "100%" }}
      >
        <div data-preview-scope className="relative h-full overflow-y-auto" style={scopeStyle(state)}>
          {layer && <div aria-hidden className="pointer-events-none absolute inset-0" style={layer} />}
          <div className="relative flex min-h-full flex-col">
            <PreviewProviders>
              <PreviewScreen screen={screen} />
            </PreviewProviders>
          </div>
        </div>
      </div>
    </section>
  );
}
