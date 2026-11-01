import * as AlertDialog from "@radix-ui/react-alert-dialog";
import * as Dialog from "@radix-ui/react-dialog";
import * as Tabs from "@radix-ui/react-tabs";
import { useRef, useState, type ChangeEvent } from "react";
import { exportAll, parseImport } from "@/lib/playground/export";
import { slugifyName } from "@/lib/playground/github-save";
import { snapshot, usePlayground } from "@/lib/playground/store";

const button =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-line px-4 text-sm";
const primary =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-ink px-4 text-sm text-bg";
const overlay = "fixed inset-0 z-50 bg-black/50";
const panel =
  "fixed left-1/2 top-1/2 z-50 flex max-h-[92dvh] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col gap-3 overflow-y-auto rounded-2xl border border-line bg-surface p-4 text-ink shadow-2xl";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fall back to a hidden textarea when the clipboard API is blocked (no HTTPS, no permission).
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

function download(filename: string, mime: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type SaveNote = { ok: boolean; text: string; url?: string };

/** Owner-only: opens a pull request that adds this design as JSON and CSS files. Never touches main. */
function GithubSave() {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SaveNote | null>(null);
  const slug = slugifyName(name);

  async function save() {
    if (!slug || busy) return;
    setBusy(true);
    setResult(null);
    try {
      const res = await fetch("/api/playground/save", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, design: snapshot() }),
      });
      const data = (await res.json().catch(() => null)) as {
        message?: string;
        pr_url?: string;
      } | null;
      if (res.ok && data?.pr_url) {
        setResult({ ok: true, text: "Pull request opened.", url: data.pr_url });
      } else {
        setResult({ ok: false, text: data?.message ?? `Could not save (error ${res.status}).` });
      }
    } catch {
      setResult({ ok: false, text: "Could not reach the server. Check your connection." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-2">
      <p className="text-sm text-muted">
        Owner only. This opens a pull request that adds the design as a JSON file and a CSS file in{" "}
        <code>app/docs/playground/designs/</code>. It does not change the live app, and nothing goes
        to <code>main</code> until you merge it.
      </p>
      <label className="grid gap-1 text-sm">
        <span className="font-semibold">Design name</span>
        <input
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setResult(null);
          }}
          maxLength={60}
          placeholder="For example: midnight-2026-11-01"
          spellCheck={false}
          className="min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-sm"
        />
      </label>
      <p className="text-xs text-muted">
        {slug ? (
          <>
            Files: <code>{slug}.json</code> and <code>{slug}.css</code>
          </>
        ) : (
          "Name this design (at least two letters or numbers) to save it."
        )}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={`${primary} disabled:opacity-50`}
          disabled={!slug || busy}
          onClick={save}
        >
          {busy ? "Saving…" : "Save to GitHub"}
        </button>
      </div>
      {result && (
        <p role="status" className={`text-sm ${result.ok ? "text-ink" : "text-accent"}`}>
          {result.text}{" "}
          {result.url && (
            <a href={result.url} target="_blank" rel="noreferrer" className="underline">
              Open the pull request
            </a>
          )}
        </p>
      )}
    </div>
  );
}

/** Export (`:root` CSS, `@theme`, JSON) and Import (pasted JSON or a file), in one dialog. */
export function ExportDialog() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("root");
  const [note, setNote] = useState("");
  const [pasted, setPasted] = useState("");
  const [importNote, setImportNote] = useState<{ ok: boolean; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const importState = usePlayground((s) => s.importState);
  // Subscribing to the whole store keeps the open dialog in step with the controls.
  const state = usePlayground((s) => s);
  const files = open ? exportAll(state) : [];

  function tryImport(text: string) {
    const result = parseImport(text);
    if (!result.ok) {
      setImportNote({ ok: false, text: result.message });
      return;
    }
    if (!importState(result.state)) {
      setImportNote({ ok: false, text: "That design could not be loaded." });
      return;
    }
    setImportNote({
      ok: true,
      text: ["Design imported. It is now showing in the preview.", ...result.notes].join(" "),
    });
    setPasted("");
  }

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 8_000_000) {
      setImportNote({
        ok: false,
        text: "That file is larger than 8 MB, so it is probably not a design.",
      });
      return;
    }
    try {
      const text = await file.text();
      setPasted(text);
      tryImport(text);
    } catch {
      setImportNote({ ok: false, text: "That file could not be read." });
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setNote("");
          setImportNote(null);
        }
      }}
    >
      <Dialog.Trigger className={button}>Export / Import</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={overlay} />
        <Dialog.Content className={panel} aria-describedby="export-desc">
          <div className="flex items-start justify-between gap-2">
            <div>
              <Dialog.Title className="font-display text-xl">Export or import</Dialog.Title>
              <Dialog.Description id="export-desc" className="text-sm text-muted">
                Copy the CSS into the app, or save the JSON to keep this design.
              </Dialog.Description>
            </div>
            <Dialog.Close className={button} aria-label="Close">
              Close
            </Dialog.Close>
          </div>
          <Tabs.Root
            value={tab}
            onValueChange={(value) => {
              setTab(value);
              setNote("");
            }}
            className="grid gap-3"
          >
            <Tabs.List aria-label="Format" className="flex flex-wrap gap-1">
              {[
                ...files.map((f) => ({ id: f.id as string, label: f.label })),
                { id: "github", label: "GitHub" },
                { id: "import", label: "Import" },
              ].map((item) => (
                <Tabs.Trigger
                  key={item.id}
                  value={item.id}
                  className="min-h-11 rounded-full border border-line px-4 text-sm data-[state=active]:bg-ink data-[state=active]:text-bg"
                >
                  {item.label}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
            {files.map((file) => (
              <Tabs.Content key={file.id} value={file.id} className="grid gap-2">
                <textarea
                  readOnly
                  aria-label={`${file.label} export`}
                  value={file.text}
                  rows={14}
                  spellCheck={false}
                  onFocus={(event) => event.currentTarget.select()}
                  className="w-full rounded-xl border border-line bg-bg p-3 font-mono text-xs"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className={primary}
                    onClick={async () =>
                      setNote(
                        (await copyText(file.text))
                          ? `${file.label} copied.`
                          : "Copy failed. Select the text and copy it by hand.",
                      )
                    }
                  >
                    Copy
                  </button>
                  <button
                    type="button"
                    className={button}
                    onClick={() => {
                      download(file.filename, file.mime, file.text);
                      setNote(`Downloaded ${file.filename}.`);
                    }}
                  >
                    Download {file.filename}
                  </button>
                  <span role="status" className="text-xs text-muted">
                    {note}
                  </span>
                </div>
              </Tabs.Content>
            ))}
            <Tabs.Content value="github">
              <GithubSave />
            </Tabs.Content>
            <Tabs.Content value="import" className="grid gap-2">
              <label className="grid gap-1 text-sm">
                <span className="font-semibold">Paste a design (JSON)</span>
                <textarea
                  value={pasted}
                  onChange={(event) => {
                    setPasted(event.target.value);
                    setImportNote(null);
                  }}
                  rows={10}
                  spellCheck={false}
                  placeholder='{"version": 1, ...}'
                  className="w-full rounded-xl border border-line bg-bg p-3 font-mono text-xs"
                />
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className={primary} onClick={() => tryImport(pasted)}>
                  Import pasted JSON
                </button>
                <button type="button" className={button} onClick={() => fileRef.current?.click()}>
                  Choose a file
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,application/json"
                  className="sr-only"
                  tabIndex={-1}
                  aria-label="Design file"
                  onChange={onFile}
                />
              </div>
              {importNote && (
                <p
                  role="status"
                  className={`text-sm ${importNote.ok ? "text-ink" : "text-accent"}`}
                >
                  {importNote.text}
                </p>
              )}
              <p className="text-xs text-muted">
                Importing replaces the whole design in this browser. Export first if you want to
                keep the current one.
              </p>
            </Tabs.Content>
          </Tabs.Root>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Reset all, behind a confirm. */
export function ResetButton() {
  const resetAll = usePlayground((s) => s.resetAll);
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger className={`${button} text-muted`}>Reset all</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={overlay} />
        <AlertDialog.Content className={panel}>
          <AlertDialog.Title className="font-display text-xl">Reset everything?</AlertDialog.Title>
          <AlertDialog.Description className="text-sm text-muted">
            This puts colours, fonts, modules, icons and wording back to how the live app looks
            today. It cannot be undone, so export first if you want to keep this design.
          </AlertDialog.Description>
          <div className="flex flex-wrap justify-end gap-2">
            <AlertDialog.Cancel className={button}>Keep my design</AlertDialog.Cancel>
            <AlertDialog.Action className={primary} onClick={resetAll}>
              Reset all
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
