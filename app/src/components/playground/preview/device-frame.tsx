import { useState, type CSSProperties, type ReactNode } from "react";
import { UiPortalProvider } from "@/components/ui";
import { backgroundLayerStyle, scopeStyle } from "@/lib/playground/scope";
import { presetVars } from "@/lib/playground/presets";
import { tierColorVars } from "@/lib/playground/tier-colors";
import type { DeviceId, PlaygroundState } from "@/lib/playground/types";
import { BEZEL, frameSize } from "./frame-size";

type Cutout = "island" | "punch" | "notch";

/** How each reference device looks: the cutout, and the simulated safe areas in px. */
const LOOK: Record<DeviceId, { cutout: Cutout; top: number; bottom: number; radius: number }> = {
  iphone15pro: { cutout: "island", top: 54, bottom: 28, radius: 48 },
  s23ultra: { cutout: "punch", top: 36, bottom: 22, radius: 30 },
  a51: { cutout: "punch", top: 36, bottom: 22, radius: 26 },
  short: { cutout: "notch", top: 30, bottom: 18, radius: 28 },
};

function Battery() {
  return (
    <svg width="26" height="12" viewBox="0 0 26 12" aria-hidden className="shrink-0">
      <rect
        x="0.5"
        y="0.5"
        width="21"
        height="11"
        rx="3"
        fill="none"
        stroke="currentColor"
        opacity="0.5"
      />
      <rect x="2" y="2" width="15" height="8" rx="1.8" fill="currentColor" />
      <rect x="23" y="4" width="2" height="4" rx="1" fill="currentColor" opacity="0.5" />
    </svg>
  );
}

function Signal() {
  return (
    <svg
      width="17"
      height="12"
      viewBox="0 0 17 12"
      aria-hidden
      className="shrink-0"
      fill="currentColor"
    >
      <rect x="0" y="8" width="3" height="4" rx="1" />
      <rect x="4.5" y="5.5" width="3" height="6.5" rx="1" />
      <rect x="9" y="3" width="3" height="9" rx="1" />
      <rect x="13.5" y="0" width="3" height="12" rx="1" />
    </svg>
  );
}

function CutoutShape({ kind }: { kind: Cutout }) {
  if (kind === "island")
    return (
      <div
        aria-hidden
        className="absolute left-1/2 top-[11px] h-[30px] w-[100px] -translate-x-1/2 rounded-full bg-black"
      />
    );
  if (kind === "punch")
    return (
      <div
        aria-hidden
        className="absolute left-1/2 top-[10px] size-[14px] -translate-x-1/2 rounded-full bg-black"
      />
    );
  return (
    <div
      aria-hidden
      className="absolute left-1/2 top-0 h-[22px] w-[120px] -translate-x-1/2 rounded-b-[16px] bg-black"
    />
  );
}

/**
 * A phone: bezel, status bar (time, signal, battery), camera cutout and home indicator around a
 * screen of the exact device size. The status bar and home strip are the simulated safe areas;
 * the content between them scrolls. The screen carries `data-preview-scope`, so every design
 * token applies inside it and nowhere else.
 */
export function DeviceFrame({
  deviceId,
  width,
  height,
  state,
  children,
}: {
  deviceId: DeviceId;
  width: number;
  height: number;
  state: PlaygroundState;
  children: ReactNode;
}) {
  const look = LOOK[deviceId];
  const layer = backgroundLayerStyle(state);
  const size = frameSize(width, height);
  // The kit's overlays (src/components/ui) open inside this screen, with its tokens.
  const [screen, setScreen] = useState<HTMLDivElement | null>(null);
  return (
    <div
      data-preview-frame
      data-device={deviceId}
      className="relative shrink-0 bg-black shadow-2xl"
      style={{
        width: size.width,
        height: size.height,
        borderRadius: look.radius + BEZEL,
        padding: BEZEL,
        // Design Playground only: the intent-level colours, live from the store.
        ...tierColorVars(state.tierColors),
        ...presetVars(state.preset),
      }}
    >
      <div
        ref={setScreen}
        data-preview-scope
        className="relative flex flex-col overflow-hidden"
        style={
          {
            ...scopeStyle(state),
            width,
            height,
            borderRadius: look.radius,
            // The simulated home strip, so the kit's sheets (src/components/ui) clear it.
            "--ui-safe-bottom": `${look.bottom}px`,
          } as CSSProperties
        }
      >
        {layer && (
          <div aria-hidden className="pointer-events-none absolute inset-0" style={layer} />
        )}
        <div
          aria-hidden
          data-safe-area="top"
          className="relative z-10 flex shrink-0 items-end justify-between px-7 pb-1 text-[13px] font-semibold tabular-nums"
          style={{ height: look.top }}
        >
          <span>9:41</span>
          <span className="flex items-center gap-1.5">
            <Signal />
            <Battery />
          </span>
        </div>
        <CutoutShape kind={look.cutout} />
        <div
          data-preview-scroll
          className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain"
        >
          <div className="relative flex min-h-full flex-col">
            <UiPortalProvider container={screen}>{children}</UiPortalProvider>
          </div>
        </div>
        <div
          aria-hidden
          data-safe-area="bottom"
          className="relative z-10 flex shrink-0 items-center justify-center"
          style={{ height: look.bottom }}
        >
          <div className="h-[5px] w-[120px] rounded-full bg-current opacity-60" />
        </div>
      </div>
    </div>
  );
}
