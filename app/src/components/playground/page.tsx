import * as Accordion from "@radix-ui/react-accordion";
import { useState, type ReactNode } from "react";
import { exportJson, exportRootCss, exportThemeCss } from "@/lib/playground/export";
import { snapshot, useHydrated, usePlayground } from "@/lib/playground/store";
import { IconPanel } from "./panels/icon-panel";
import { LayoutPanel } from "./panels/layout-panel";
import { SizingPanel } from "./panels/sizing-panel";
import { ThemePanel } from "./panels/theme-panel";
import { TypePanel } from "./panels/type-panel";
import { UxPanel } from "./panels/ux-panel";
import { PreviewStage } from "./preview/preview-stage";

/** Sidebar sections, in priority order: modules, colours and images, copy and fonts, icons, RGB and size. */
const SECTIONS: { id: string; title: string; body: ReactNode }[] = [
  { id: "modules", title: "1. Modules", body: <LayoutPanel /> },
  { id: "colours", title: "2. Colours and images", body: <ThemePanel /> },
  { id: "copy", title: "3. Copy and fonts", body: <TypePanel /> },
  { id: "icons", title: "4. Icons", body: <IconPanel /> },
  { id: "sizing", title: "5. RGB and size", body: <SizingPanel /> },
];

export function PlaygroundPage() {
  const hydrated = useHydrated();
  const [open, setOpen] = useState<string[]>(["modules"]);
  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-4 py-2">
        <div>
          <h1 className="font-display text-xl">INTENTS design playground</h1>
          <p className="text-xs text-muted">Mock data only. Changes stay in this browser.</p>
        </div>
        <ExportBar />
      </header>
      {!hydrated ? (
        <p className="p-6 text-muted">Loading your saved design…</p>
      ) : (
        <div className="grid gap-4 p-4 lg:grid-cols-[minmax(300px,380px)_1fr]">
          <aside aria-label="Controls" className="lg:sticky lg:top-4 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
            <div className="mb-3 rounded-2xl border border-line bg-surface p-3">
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Design checks</h2>
              <UxPanel />
            </div>
            <Accordion.Root type="multiple" value={open} onValueChange={setOpen} className="grid gap-2">
              {SECTIONS.map((section) => (
                <Accordion.Item key={section.id} value={section.id} className="rounded-2xl border border-line bg-surface">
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
          <PreviewStage />
        </div>
      )}
    </div>
  );
}

function ExportBar() {
  const resetAll = usePlayground((s) => s.resetAll);
  const importState = usePlayground((s) => s.importState);
  const [note, setNote] = useState("");

  async function copy(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNote(`${label} copied`);
    } catch {
      setNote("Copy failed. Your browser blocked the clipboard.");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-1 text-sm">
      <button type="button" className="min-h-11 rounded-full border border-line px-3" onClick={() => copy("CSS", exportRootCss(snapshot()))}>
        Copy :root CSS
      </button>
      <button type="button" className="min-h-11 rounded-full border border-line px-3" onClick={() => copy("@theme", exportThemeCss(snapshot()))}>
        Copy @theme
      </button>
      <button type="button" className="min-h-11 rounded-full border border-line px-3" onClick={() => copy("JSON", exportJson(snapshot()))}>
        Copy JSON
      </button>
      <button
        type="button"
        className="min-h-11 rounded-full border border-line px-3"
        onClick={async () => {
          try {
            const text = await navigator.clipboard.readText();
            setNote(importState(JSON.parse(text)) ? "Design imported" : "That is not a playground design");
          } catch {
            setNote("Paste failed. Could not read a design from the clipboard.");
          }
        }}
      >
        Import JSON
      </button>
      <button type="button" className="min-h-11 rounded-full px-3 text-muted" onClick={resetAll}>
        Reset all
      </button>
      {note && (
        <span role="status" className="text-xs text-muted">
          {note}
        </span>
      )}
    </div>
  );
}
