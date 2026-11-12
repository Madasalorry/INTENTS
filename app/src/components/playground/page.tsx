import { Accordion } from "radix-ui";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { checkState } from "@/lib/playground/rules";
import { snapshot, usePlayground } from "@/lib/playground/store";
import { ExportDialog, ResetButton } from "./export-dialog";
import { PublishControls } from "./publish-controls";
import { IconPanel } from "./panels/icon-panel";
import { LayoutPanel } from "./panels/layout-panel";
import { PhotosPanel } from "./panels/photos-panel";
import { SizingPanel } from "./panels/sizing-panel";
import { ThemePanel } from "./panels/theme-panel";
import { TypePanel } from "./panels/type-panel";
import { UxPanel } from "./panels/ux-panel";
import { PreviewStage } from "./preview/preview-stage";
import {
  clearSaveNotice,
  installSafeStorage,
  reportBlocked,
  useSaveStatus,
} from "./preview/safe-storage";

/** Sidebar sections, in priority order: modules, colours and images, copy and fonts, icons, RGB and size, sample profile photos. */
const SECTIONS: { id: string; title: string; body: ReactNode }[] = [
  { id: "modules", title: "1. Modules", body: <LayoutPanel /> },
  { id: "colours", title: "2. Colours and images", body: <ThemePanel /> },
  { id: "copy", title: "3. Copy and fonts", body: <TypePanel /> },
  { id: "icons", title: "4. Icons", body: <IconPanel /> },
  { id: "sizing", title: "5. RGB and size", body: <SizingPanel /> },
  { id: "photos", title: "6. Sample profile photos", body: <PhotosPanel /> },
];

/**
 * Load the saved design once, in the browser. A damaged or old save, a blocked localStorage and a
 * full one all end with the page ready and running (from the defaults or from memory), never
 * with an error.
 */
function useReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let active = true;
    try {
      installSafeStorage();
    } catch {
      reportBlocked();
    }
    const persist = usePlayground.persist as typeof usePlayground.persist | undefined;
    if (!persist) {
      reportBlocked();
      setReady(true);
      return;
    }
    Promise.resolve()
      .then(() => persist.rehydrate())
      .catch(() => reportBlocked())
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);
  return ready;
}

function SaveIndicator() {
  const status = useSaveStatus();
  if (status.kind === "saved") {
    return (
      <p role="status" className="flex items-center gap-1 text-xs text-muted">
        <span aria-hidden className="inline-block size-2 rounded-full bg-accent" />
        Saved
      </p>
    );
  }
  if (status.kind === "memory") {
    return (
      <p role="status" className="text-xs text-muted">
        Not saved
      </p>
    );
  }
  return <p role="status" className="sr-only" />;
}

function Notice() {
  const status = useSaveStatus();
  if (status.kind === "memory") {
    const why =
      status.reason === "full"
        ? "Your design is too big to save in this browser (a large background image is the usual cause)."
        : "This browser is not letting the playground save.";
    return (
      <p className="border-b border-line bg-surface px-4 py-2 text-sm text-muted">
        {why} Everything still works and stays until you close this tab. Use Export / Import to keep
        a copy.
      </p>
    );
  }
  if (status.kind === "reset") {
    return (
      <p className="flex flex-wrap items-center gap-2 border-b border-line bg-surface px-4 py-2 text-sm text-muted">
        {status.reason === "old"
          ? "An older saved design was from a different version, so we started fresh."
          : "The earlier saved design could not be read, so we started fresh."}
        <button
          type="button"
          className="min-h-11 rounded-full border border-line px-3 text-ink"
          onClick={clearSaveNotice}
        >
          Dismiss
        </button>
      </p>
    );
  }
  return null;
}

/** The design checks, pinned above the sections: a one-line status that expands. */
function UxStatus() {
  const [open, setOpen] = useState(false);
  // Re-run when anything the checks read changes.
  usePlayground((s) => s.theme);
  usePlayground((s) => s.layout);
  usePlayground((s) => s.type);
  usePlayground((s) => s.icons);
  const acknowledged = usePlayground((s) => s.ux.acknowledged);
  let found: ReturnType<typeof checkState> = [];
  try {
    found = checkState(snapshot()).filter((item) => !acknowledged.includes(item.id));
  } catch {
    found = [];
  }
  const count = found.length;

  // The panel is only mounted while open, so announce new locked findings from here while it
  // is closed. (When it is open the panel's own live region does it.)
  const seenLocked = useRef<Set<string> | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const lockedKey = found
    .filter((item) => item.severity === "locked")
    .map((item) => item.id)
    .join("|");
  useEffect(() => {
    const locked = found.filter((item) => item.severity === "locked");
    const seen = seenLocked.current;
    seenLocked.current = new Set(locked.map((item) => item.id));
    if (seen === null || open) return; // first run, or the open panel announces
    const fresh = locked.filter((item) => !seen.has(item.id));
    if (fresh.length) setAnnouncement(`Locked design rule: ${fresh[0].message}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lockedKey, open]);
  const label =
    count === 0 ? "No design warnings" : `${count} design ${count === 1 ? "warning" : "warnings"}`;
  return (
    <div className="rounded-2xl border border-line bg-surface">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="ux-checks"
        onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full items-center justify-between gap-2 px-4 text-left text-sm font-semibold"
      >
        <span>
          Design checks{" "}
          <span className={`font-normal ${count ? "text-accent" : "text-muted"}`}>· {label}</span>
        </span>
        <span aria-hidden>{open ? "−" : "+"}</span>
      </button>
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
      {open && (
        <div id="ux-checks" className="max-h-[40dvh] overflow-y-auto px-4 pb-4">
          <UxPanel />
        </div>
      )}
    </div>
  );
}

export function PlaygroundPage() {
  const ready = useReady();
  const [open, setOpen] = useState<string[]>(["modules"]);
  return (
    <div className="flex min-h-dvh flex-col bg-bg text-ink lg:h-dvh lg:overflow-hidden">
      <a
        href="#controls"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-3 focus:text-bg"
      >
        Skip to controls
      </a>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-2">
        <div className="min-w-0">
          <h1 className="font-display text-xl">INTENTS design playground</h1>
          <p className="text-xs text-muted">
            Owner only. Mock data. Changes stay in this browser until you publish.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SaveIndicator />
          <ExportDialog />
          <ResetButton />
          <PublishControls />
        </div>
      </header>
      <Notice />
      {!ready ? (
        <p className="p-6 text-muted">Loading your saved design…</p>
      ) : (
        <div className="flex min-w-0 flex-1 flex-col gap-2 p-4 lg:grid lg:min-h-0 lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)] lg:grid-rows-1 lg:gap-4">
          <PreviewStage className="lg:order-2" />
          <aside
            id="controls"
            tabIndex={-1}
            aria-label="Controls"
            className="grid min-w-0 content-start gap-3 lg:order-1 lg:min-h-0 lg:overflow-y-auto lg:pr-1"
          >
            <div className="lg:sticky lg:top-0 lg:z-10">
              <UxStatus />
            </div>
            <Accordion.Root
              type="multiple"
              value={open}
              onValueChange={setOpen}
              className="grid gap-2"
            >
              {SECTIONS.map((section) => (
                <Accordion.Item
                  key={section.id}
                  value={section.id}
                  className="rounded-2xl border border-line bg-surface"
                >
                  <Accordion.Header>
                    <Accordion.Trigger className="flex min-h-11 w-full items-center justify-between px-4 text-left font-semibold">
                      {section.title}
                      <span aria-hidden>{open.includes(section.id) ? "−" : "+"}</span>
                    </Accordion.Trigger>
                  </Accordion.Header>
                  <Accordion.Content className="px-4 pb-4">{section.body}</Accordion.Content>
                </Accordion.Item>
              ))}
            </Accordion.Root>
          </aside>
        </div>
      )}
    </div>
  );
}
