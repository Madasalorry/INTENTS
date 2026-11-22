// Design Playground only: send the current design to the live demo, take it back, or open the demo.
import { useState } from "react";
import { publishDesign, revertDesign } from "@/lib/playground-publish.functions";
import { snapshot } from "@/lib/playground/store";

const button =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-line px-4 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const primary =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-ink px-4 text-sm text-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function PublishControls() {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function run(action: "publish" | "revert") {
    setBusy(true);
    setNote("");
    try {
      const result =
        action === "publish"
          ? await publishDesign({ data: { design: snapshot() } })
          : await revertDesign();
      if (!result.ok) setNote(result.message);
      else {
        setNote(
          action === "publish"
            ? `Published (version ${result.version}). Testers see it on their next page load.`
            : `Back to the built-in design (version ${result.version}).`,
        );
        // Cross-tab signal: an open demo tab sees this change and refetches the published design at once.
        try {
          if (action === "publish") localStorage.setItem("intents-playground-v1", String(Date.now()));
          else localStorage.removeItem("intents-playground-v1");
        } catch {
          // Storage can be blocked (private window): the other tab then reads the server copy.
        }
      }
    } catch {
      setNote("Could not reach the server, or you are not signed in as the owner.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className={primary} disabled={busy} onClick={() => run("publish")}>
        {busy ? "Working…" : "Publish to demo"}
      </button>
      <button type="button" className={button} disabled={busy} onClick={() => run("revert")}>
        Revert to built-in
      </button>
      <a href="/" target="_blank" rel="noopener noreferrer" className={button}>
        Open demo
      </a>
      <p role="status" className="basis-full text-xs text-muted">
        {note}
      </p>
    </div>
  );
}
