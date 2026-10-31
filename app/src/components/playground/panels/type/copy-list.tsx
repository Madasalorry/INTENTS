import { useState } from "react";
import type { CopyKey } from "@/lib/copy";
import { usePlayground } from "@/lib/playground/store";
import {
  buildGroups,
  defaultText,
  isLocked,
  missingPlaceholders,
  placeholdersOf,
  unknownPlaceholders,
} from "./copy-logic";

function CopyRow({ copyKey }: { copyKey: CopyKey }) {
  const override = usePlayground((s) => s.type.copy[copyKey]);
  const setCopy = usePlayground((s) => s.setCopy);
  const fallback = defaultText(copyKey);
  const value = override ?? fallback;
  const edited = override !== undefined;
  const holders = placeholdersOf(fallback);
  const missing = missingPlaceholders(copyKey, value);
  const unknown = unknownPlaceholders(copyKey, value);
  const id = `copy-${copyKey}`;
  const fieldClass = "min-h-11 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm";
  return (
    <li data-copy-row={copyKey} className="grid gap-1 border-b border-line/60 py-2">
      <div className="flex flex-wrap items-center gap-x-2">
        <label htmlFor={id} className="text-xs font-semibold text-muted">
          {copyKey}
        </label>
        {edited && (
          <span data-edited className="rounded-full bg-accent px-2 text-xs text-accent-ink">
            edited
          </span>
        )}
        {isLocked(copyKey) && (
          <span className="rounded-full border border-line px-2 text-xs text-muted">
            locked wording
          </span>
        )}
      </div>
      <div className="flex items-start gap-1">
        {value.length > 48 || value.includes("\n") ? (
          <textarea
            id={id}
            rows={Math.min(5, Math.ceil(value.length / 40))}
            value={value}
            onChange={(event) =>
              setCopy(copyKey, event.target.value === fallback ? null : event.target.value)
            }
            className={fieldClass}
          />
        ) : (
          <input
            id={id}
            type="text"
            value={value}
            onChange={(event) =>
              setCopy(copyKey, event.target.value === fallback ? null : event.target.value)
            }
            className={fieldClass}
          />
        )}
        <button
          type="button"
          disabled={!edited}
          onClick={() => setCopy(copyKey, null)}
          aria-label={`Reset wording for ${copyKey}`}
          className="min-h-11 min-w-11 rounded-full text-xs text-muted hover:bg-bg disabled:opacity-40"
        >
          Reset
        </button>
      </div>
      {holders.length > 0 && (
        <p className="text-xs text-muted">
          Placeholders:{" "}
          {holders.map((name) => (
            <code key={name} className="mr-1 rounded bg-bg px-1">{`{${name}}`}</code>
          ))}
          are filled in by the screen. Keep them where the value should appear.
        </p>
      )}
      {missing.length > 0 && (
        <p role="status" className="text-xs text-muted">
          Heads up: {missing.map((name) => `{${name}}`).join(", ")} is not in this wording, so that
          value will not show.
        </p>
      )}
      {unknown.length > 0 && (
        <p role="status" className="text-xs text-muted">
          Heads up: {unknown.map((name) => `{${name}}`).join(", ")} is never filled in on this
          screen and will show as typed.
        </p>
      )}
      {value.trim() === "" && (
        <p role="status" className="text-xs text-muted">
          Heads up: empty wording hides this text.
        </p>
      )}
      {isLocked(copyKey) && (
        <p className="text-xs text-muted">
          This is one of the three badge words from docs/12_COPY_RULES.md. The UX check flags
          changes.
        </p>
      )}
    </li>
  );
}

/** Every copy key, grouped by area and searchable, each with its own input and reset. */
export function CopyList() {
  const copy = usePlayground((s) => s.type.copy);
  const resetCopy = usePlayground((s) => s.resetCopy);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const groups = buildGroups(copy, query);
  const searching = query.trim() !== "";
  const total = groups.reduce((sum, group) => sum + group.keys.length, 0);
  const editedCount = Object.keys(copy).length;
  return (
    <section aria-label="Wording" className="grid gap-2 border-t border-line pt-2">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold">Wording</h3>
        <span className="text-xs tabular-nums text-muted" data-testid="copy-edited-count">
          {editedCount} edited
        </span>
      </div>
      <input
        type="search"
        aria-label="Search wording"
        placeholder="Search wording or key"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="min-h-11 rounded-xl border border-line bg-surface px-3 text-sm"
      />
      <button
        type="button"
        onClick={resetCopy}
        disabled={editedCount === 0}
        className="min-h-11 rounded-full border border-line px-3 text-sm text-muted hover:bg-bg disabled:opacity-40"
      >
        Reset all wording
      </button>
      {total === 0 && <p className="text-xs text-muted">No wording matches "{query}".</p>}
      {groups.map((group) => {
        const isOpen = searching || open[group.id] === true;
        const groupEdited = group.keys.filter((key) => copy[key] !== undefined).length;
        return (
          <details
            key={group.id}
            open={isOpen}
            onToggle={(event) => {
              const next = event.currentTarget.open;
              if (!searching)
                setOpen((prev) => (prev[group.id] === next ? prev : { ...prev, [group.id]: next }));
            }}
            data-copy-group={group.id}
          >
            <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-sm font-semibold">
              <span>{group.label}</span>
              <span className="text-xs font-normal tabular-nums text-muted">
                {group.keys.length}
                {groupEdited > 0 ? `, ${groupEdited} edited` : ""}
              </span>
            </summary>
            {isOpen && (
              <ul>
                {group.keys.map((key) => (
                  <CopyRow key={key} copyKey={key} />
                ))}
              </ul>
            )}
          </details>
        );
      })}
    </section>
  );
}
