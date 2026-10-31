import { usePlayground } from "@/lib/playground/store";
import { ToggleControl } from "../controls";

/**
 * TYPOGRAPHY AGENT owns this file and lib/playground/fonts.ts. Starter: the click-to-edit
 * switch only. Add font family pickers (body and display), weight, size and line-height
 * controls bound to the type tokens, a list of every editable copy key, and reset.
 * Copy edits live only in the playground state; they never write to src/lib/copy.ts.
 */
export function TypePanel() {
  const editing = usePlayground((s) => s.type.editing);
  const edited = usePlayground((s) => Object.keys(s.type.copy).length);
  const setCopyEditing = usePlayground((s) => s.setCopyEditing);
  const resetCopy = usePlayground((s) => s.resetCopy);
  return (
    <div>
      <ToggleControl label="Click text in the preview to edit" checked={editing} onChange={setCopyEditing} hint="Edits stay in this playground. They do not change the app's wording." />
      <p className="text-xs text-muted">{edited} edited</p>
      <button type="button" onClick={resetCopy} className="min-h-11 text-sm text-muted">
        Reset wording
      </button>
    </div>
  );
}
