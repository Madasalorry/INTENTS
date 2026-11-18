import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { DEVICES, SCREEN_IDS, defaultState, type ScreenId } from "@/lib/playground/types";
import { MOCK_INBOX } from "@/lib/playground/mock-data";
import { usePlayground } from "@/lib/playground/store";
import { DeviceFrame } from "./device-frame";
import { frameSize } from "./frame-size";
import { PreviewProviders, PreviewScreen } from "./screens";

/** Design Playground only: the redesign screens sit on their own line of pills, below the originals. */
const isRevised = (id: ScreenId) => id === "discovery" || id.endsWith("-redesign");

const SCREEN_LABEL: Record<ScreenId, string> = {
  landing: "Landing",
  onboarding: "Onboarding",
  discover: "Discover",
  inbox: "Inbox",
  chat: "Chat",
  you: "You",
  kit: "Kit",
  discovery: "Discover (redesign)",
  "you-redesign": "You (redesign)",
  "chat-redesign": "Chat (redesign)",
  "inbox-redesign": "Inbox (redesign)",
  "landing-redesign": "Landing (redesign)",
  "onboarding-redesign": "Onboarding (redesign)",
  "signin-redesign": "Sign-in (redesign)",
  "notice-redesign": "Privacy notice (redesign)",
  "express-redesign": "Express interest (redesign)",
};

/** What the live app looks like today: warm paper, default modules, no icons, original wording. */
const DEFAULTS = defaultState();

const FIT_KEY = "intents.playground.fit";
const GAP = 24;
const CAPTION = 28;
const PAD = 16;

function readFit(): boolean {
  try {
    return window.localStorage.getItem(FIT_KEY) !== "100";
  } catch {
    return true;
  }
}

function writeFit(fit: boolean) {
  try {
    window.localStorage.setItem(FIT_KEY, fit ? "fit" : "100");
  } catch {
    // A per-viewer convenience only: ignore a blocked store.
  }
}

const chip = (on: boolean) =>
  `inline-flex min-h-11 shrink-0 items-center rounded-full border border-line px-3 text-sm lg:px-4 ${on ? "bg-ink text-bg" : "bg-surface text-ink"}`;

/**
 * The live preview: a phone frame holding the real screens, restyled by the playground state on
 * every change. Fit scales the whole frame to the space available; 100% shows it at true size.
 */
export function PreviewStage({ className = "" }: { className?: string }) {
  const state = usePlayground((s) => s);
  const { screen, device: deviceId } = state.view;
  const setScreen = usePlayground((s) => s.setScreen);
  const setDevice = usePlayground((s) => s.setDevice);
  const device = DEVICES.find((d) => d.id === deviceId) ?? DEVICES[0];

  const [fit, setFit] = useState(true);
  const [compare, setCompare] = useState(false);
  const [hidden, setHidden] = useState(false);
  // Phones: show the preview full screen, at close to real size.
  const [expanded, setExpanded] = useState(false);
  const [inboxOpen, setInboxOpen] = useState<string | null>(null);
  const [area, setArea] = useState<{ w: number; h: number } | null>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => setFit(readFit()), []);

  useLayoutEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const measure = () => setArea({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [hidden]);

  useEffect(() => {
    if (!expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [expanded]);

  const go = useCallback(
    (next: ScreenId) => {
      setInboxOpen(null);
      setScreen(next);
    },
    [setScreen],
  );

  function openReceived() {
    setScreen("inbox");
    setInboxOpen(MOCK_INBOX[0].sender.profile_id);
  }

  function onTabKey(event: KeyboardEvent, index: number) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const target = SCREEN_IDS[event.key === "Home" ? 0 : SCREEN_IDS.length - 1];
      go(target);
      tabRefs.current[target]?.focus();
      return;
    }
    if (!step) return;
    event.preventDefault();
    const target = SCREEN_IDS[(index + step + SCREEN_IDS.length) % SCREEN_IDS.length];
    go(target);
    tabRefs.current[target]?.focus();
  }

  const size = frameSize(device.width, device.height);
  const frames = compare ? 2 : 1;
  const totalW = size.width * frames + GAP * (frames - 1);
  const totalH = size.height + (compare ? CAPTION : 0);
  const scale =
    fit && area && area.w > 0 && area.h > 0
      ? Math.max(0.15, Math.min(1, (area.w - PAD) / totalW, (area.h - PAD) / totalH))
      : 1;

  const interestHidden = state.layout.modules.some((m) => m.id === "interestBadge" && !m.visible);
  const showingBadge = screen === "inbox" && inboxOpen !== null;
  const hint = showingBadge
    ? interestHidden
      ? "The interest badge module is hidden, so only the plain word shows. Turn it on under Modules."
      : "This is the only place the interest badge appears: a received interest, opened."
    : screen === "discover"
      ? "Swipe left or right to move between people. Swiping only browses; it never sends or passes."
      : "The interest badge only appears on a received interest: Inbox, then open a profile.";

  function renderFrame(current: boolean) {
    const s = current ? state : DEFAULTS;
    const body = (
      <DeviceFrame deviceId={device.id} width={device.width} height={device.height} state={s}>
        <PreviewProviders state={s} interactive={current}>
          <PreviewScreen
            screen={screen}
            modules={s.layout.modules}
            onScreen={go}
            inboxOpen={inboxOpen}
            onInboxOpen={setInboxOpen}
          />
        </PreviewProviders>
      </DeviceFrame>
    );
    return (
      <div key={current ? "current" : "defaults"} className="shrink-0">
        {compare && (
          <p
            className="text-center text-sm font-semibold"
            style={{
              height: CAPTION * scale,
              lineHeight: `${CAPTION * scale}px`,
              fontSize: 14 * Math.max(scale, 0.75),
            }}
          >
            {current ? "Your design" : "Live app today"}
          </p>
        )}
        <div
          style={{ width: size.width * scale, height: size.height * scale }}
          {...(current ? {} : { inert: true, "aria-hidden": true })}
        >
          <div
            style={{
              width: size.width,
              height: size.height,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
            }}
          >
            {body}
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <section
        aria-label="Preview"
        className={`${className} flex min-h-0 min-w-0 flex-col gap-2 max-lg:contents lg:h-full`}
      >
        <div role="tablist" aria-label="Screen" className="grid gap-1">
          {[false, true].map((revised) => (
            <div
              key={revised ? "revised" : "original"}
              role="presentation"
              className="flex flex-wrap gap-1 lg:justify-center"
            >
              {SCREEN_IDS.map((id, index) =>
                isRevised(id) !== revised ? null : (
                  <button
                    key={id}
                    ref={(el) => {
                      tabRefs.current[id] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`preview-tab-${id}`}
                    aria-selected={screen === id}
                    aria-controls="preview-frame"
                    tabIndex={screen === id ? 0 : -1}
                    onClick={() => go(id)}
                    onKeyDown={(event) => onTabKey(event, index)}
                    className={chip(screen === id)}
                  >
                    {SCREEN_LABEL[id]}
                  </button>
                ),
              )}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 lg:justify-center">
          <label className="flex shrink-0 items-center gap-2 text-sm lg:hidden">
            <span className="sr-only">Device</span>
            <select
              value={deviceId}
              onChange={(event) => setDevice(event.target.value as typeof deviceId)}
              className="min-h-11 rounded-full border border-line bg-surface px-3 text-sm text-ink"
            >
              {DEVICES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label} · {item.width}×{item.height}
                </option>
              ))}
            </select>
          </label>
          <div
            role="radiogroup"
            aria-label="Device"
            className="hidden w-full gap-1 lg:flex lg:flex-wrap lg:justify-center"
          >
            {DEVICES.map((item) => (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={deviceId === item.id}
                title={`${item.width}×${item.height}`}
                aria-label={`${item.label}, ${item.width} by ${item.height}`}
                onClick={() => setDevice(item.id)}
                className={`${chip(deviceId === item.id)} !px-3 !text-xs`}
              >
                {item.label.replace(" (700 px)", "")}
              </button>
            ))}
          </div>
          <div role="radiogroup" aria-label="Size" className="flex shrink-0 gap-1">
            <button
              type="button"
              role="radio"
              aria-checked={fit}
              onClick={() => {
                setFit(true);
                writeFit(true);
              }}
              className={chip(fit)}
            >
              Fit
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={!fit}
              onClick={() => {
                setFit(false);
                writeFit(false);
              }}
              className={chip(!fit)}
            >
              100%
            </button>
          </div>
          <span className="shrink-0 text-xs tabular-nums text-muted">
            {device.width}×{device.height} · {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            aria-pressed={compare}
            onClick={() => setCompare(!compare)}
            className={chip(compare)}
          >
            Compare with live
          </button>
          <button
            type="button"
            onClick={openReceived}
            aria-describedby="preview-hint"
            className={chip(showingBadge)}
          >
            Open a received interest
          </button>
          <button
            type="button"
            aria-expanded={!hidden}
            onClick={() => setHidden(!hidden)}
            className={`${chip(false)} lg:hidden`}
          >
            {hidden ? "Show preview" : "Hide preview"}
          </button>
        </div>
        <p id="preview-hint" className="hidden text-center text-xs text-muted lg:block">
          {hint}
        </p>

        {expanded && (
          <div className="fixed inset-x-0 top-0 z-[60] flex h-[61px] items-center gap-2 border-b border-line bg-surface px-3 lg:hidden">
            <span className="font-semibold">Preview</span>
            <label className="min-w-0 flex-1">
              <span className="sr-only">Screen</span>
              <select
                value={screen}
                onChange={(event) => go(event.target.value as ScreenId)}
                className="min-h-11 w-full rounded-full border border-line bg-surface px-3 text-sm text-ink"
              >
                {SCREEN_IDS.map((id) => (
                  <option key={id} value={id}>
                    {SCREEN_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" onClick={() => setExpanded(false)} className={chip(true)}>
              Close
            </button>
          </div>
        )}
        <div
          className={`relative lg:contents ${hidden ? "max-lg:hidden" : ""} ${
            expanded
              ? "max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:top-[61px] max-lg:z-50 max-lg:bg-bg max-lg:p-2"
              : `max-lg:-mx-4 max-lg:border-y max-lg:border-line max-lg:bg-bg max-lg:px-4 max-lg:py-2 ${fit ? "max-lg:sticky max-lg:top-0 max-lg:z-20" : ""}`
          }`}
        >
          <div
            ref={areaRef}
            id="preview-frame"
            role="tabpanel"
            aria-labelledby={`preview-tab-${screen}`}
            aria-label={`${SCREEN_LABEL[screen]} on ${device.label}`}
            className={`flex min-h-0 overflow-auto rounded-2xl bg-line/40 p-2 lg:flex-1 ${expanded ? "max-lg:h-full" : fit ? "h-[38dvh] lg:h-auto" : ""} ${hidden ? "hidden" : ""}`}
          >
            <div className="m-auto flex shrink-0" style={{ gap: GAP * scale }}>
              {compare && renderFrame(false)}
              {renderFrame(true)}
            </div>
          </div>
          {!expanded && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="absolute right-3 top-3 z-10 inline-flex min-h-11 items-center rounded-full border border-line bg-surface/95 px-3 text-sm font-semibold text-ink shadow-sm lg:hidden"
            >
              Enlarge
            </button>
          )}
        </div>
      </section>
      <p role="note" className="text-xs text-muted lg:hidden">
        {hint}
      </p>
    </>
  );
}
