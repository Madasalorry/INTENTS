import { useEffect, useMemo, useRef, useState } from "react";
import { checkState, type Severity, type Violation } from "@/lib/playground/rules";
import { usePlayground } from "@/lib/playground/store";
import type { PlaygroundState } from "@/lib/playground/types";

/**
 * UX AGENT owns this file and lib/playground/rules.ts. Policy (decided): warn only. Findings
 * update live as the design changes. Each one can be fixed in one step or kept (acknowledged);
 * nothing is ever blocked or applied for the user.
 */

const GROUPS: { severity: Severity; title: string; chip: string }[] = [
  { severity: "locked", title: "Locked rules", chip: "border-red-700/40 bg-red-50 text-red-900" },
  { severity: "warn", title: "Warnings", chip: "border-amber-700/40 bg-amber-50 text-amber-900" },
  { severity: "info", title: "Notes", chip: "border-line bg-bg text-muted" },
];

function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

export function UxPanel() {
  // Subscribe to every slice the checks read, so findings update on each change.
  const view = usePlayground((s) => s.view);
  const theme = usePlayground((s) => s.theme);
  const layout = usePlayground((s) => s.layout);
  const type = usePlayground((s) => s.type);
  const icons = usePlayground((s) => s.icons);
  const ux = usePlayground((s) => s.ux);
  // Design Playground only: the tier colours and preset are part of the state the checks receive.
  const tierColors = usePlayground((s) => s.tierColors);
  const preset = usePlayground((s) => s.preset);
  const unacknowledge = usePlayground((s) => s.unacknowledge);
  const acknowledge = usePlayground((s) => s.acknowledge);

  const all = useMemo(
    () => checkState({ version: 1, view, theme, layout, type, icons, ux, tierColors, preset, redesign: usePlayground.getState().redesign }),
    [view, theme, layout, type, icons, ux, tierColors, preset],
  );
  const kept = all.filter((item) => ux.acknowledged.includes(item.id));
  const open = all.filter((item) => !ux.acknowledged.includes(item.id));
  const count = (severity: Severity) => open.filter((item) => item.severity === severity).length;

  // Polite announcement for locked findings that appear after the first render.
  const [announcement, setAnnouncement] = useState("");
  const seenLocked = useRef<Set<string> | null>(null);
  useEffect(() => {
    const lockedNow = open.filter((item) => item.severity === "locked");
    if (seenLocked.current == null) {
      seenLocked.current = new Set(lockedNow.map((item) => item.id));
      return;
    }
    const fresh = lockedNow.filter((item) => !seenLocked.current?.has(item.id));
    seenLocked.current = new Set(lockedNow.map((item) => item.id));
    if (fresh.length > 0) {
      setAnnouncement(
        `New locked rule finding${fresh.length > 1 ? "s" : ""}: ${fresh.map((item) => item.message).join(" ")}`,
      );
    }
  }, [open]);

  const summaryRef = useRef<HTMLParagraphElement>(null);

  function applyFix(item: Violation) {
    if (!item.fix) return;
    // One atomic store update, from the freshest state.
    const current = usePlayground.getState();
    const state: PlaygroundState = {
      version: current.version,
      view: current.view,
      theme: current.theme,
      layout: current.layout,
      type: current.type,
      icons: current.icons,
      ux: current.ux,
      // Design Playground only
      tierColors: current.tierColors,
      preset: current.preset,
      redesign: current.redesign,
    };
    usePlayground.setState(item.fix.apply(state));
    // The fixed row disappears, so move focus somewhere that still exists.
    summaryRef.current?.focus();
  }

  return (
    <section aria-label="Design checks" className="grid gap-3 text-sm">
      <p ref={summaryRef} tabIndex={-1} className="flex flex-wrap items-center gap-2 outline-none">
        {open.length === 0 ? (
          <span className="rounded-full border border-emerald-700/40 bg-emerald-50 px-3 py-1 font-semibold text-emerald-900">
            All clear
          </span>
        ) : (
          GROUPS.map((group) => (
            <span
              key={group.severity}
              className={`rounded-full border px-3 py-1 font-semibold ${group.chip} ${count(group.severity) === 0 ? "opacity-50" : ""}`}
            >
              {group.severity === "locked"
                ? plural(count("locked"), "locked", "locked")
                : group.severity === "warn"
                  ? plural(count("warn"), "warning", "warnings")
                  : plural(count("info"), "note", "notes")}
            </span>
          ))
        )}
        {kept.length > 0 && <span className="text-xs text-muted">{kept.length} kept</span>}
      </p>
      <p className="text-xs text-muted">
        Checks only warn. Nothing is blocked, and nothing changes until you press Fix.
      </p>

      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>

      {GROUPS.map((group) => {
        const items = open.filter((item) => item.severity === group.severity);
        if (items.length === 0) return null;
        return (
          <div key={group.severity}>
            <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">
              {group.title}
            </h3>
            <ul className="grid gap-2">
              {items.map((item) => (
                <FindingRow
                  key={item.id}
                  item={item}
                  chip={group.chip}
                  onFix={() => applyFix(item)}
                  onKeep={() => acknowledge(item.id)}
                />
              ))}
            </ul>
          </div>
        );
      })}

      {kept.length > 0 && (
        <details className="rounded-xl border border-line">
          <summary className="flex min-h-11 cursor-pointer items-center px-3 font-semibold">
            Kept ({kept.length})
          </summary>
          <ul className="grid gap-2 px-3 pb-3">
            {kept.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0 flex-1 text-xs text-muted">
                  <span className="font-semibold text-ink">{item.rule}.</span> {item.message}
                </span>
                <button
                  type="button"
                  onClick={() => unacknowledge(item.id)}
                  aria-label={`Undo keep: ${item.rule}, ${item.target ?? "design"}`}
                  className="min-h-11 rounded-full border border-line px-3"
                >
                  Undo
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function FindingRow({
  item,
  chip,
  onFix,
  onKeep,
}: {
  item: Violation;
  chip: string;
  onFix: () => void;
  onKeep: () => void;
}) {
  return (
    <li
      data-finding={item.id}
      data-severity={item.severity}
      className={`rounded-xl border bg-surface p-3 ${item.severity === "locked" ? "border-red-700/50" : "border-line"}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold">{item.rule}</p>
        {item.target && (
          <code className={`rounded-full border px-2 py-0.5 text-xs ${chip}`}>{item.target}</code>
        )}
      </div>
      <p className="mt-1 text-muted">{item.message}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {item.fix && (
          <button
            type="button"
            onClick={onFix}
            aria-label={`Fix: ${item.fix.label} (${item.rule}, ${item.target ?? "design"})`}
            className="min-h-11 rounded-full bg-ink px-4 font-semibold text-bg"
          >
            Fix
            <span className="ml-1 font-normal opacity-80">{item.fix.label}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onKeep}
          aria-label={`Keep as is (${item.rule}, ${item.target ?? "design"})`}
          className="min-h-11 rounded-full border border-line px-4"
        >
          Keep
        </button>
      </div>
    </li>
  );
}
