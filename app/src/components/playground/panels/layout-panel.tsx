import { MODULE_LABEL } from "@/components/screens";
import { usePlayground } from "@/lib/playground/store";
import { ToggleControl } from "../controls";
import { ModuleOptions } from "./module-options";

/**
 * LAYOUT AGENT owns this file (and lib/playground/layout-logic.ts if needed).
 * Starter: reorder with up/down, show or hide. Replace with drag-and-drop plus keyboard
 * reordering, and the per-module options the Controls Agent adds (look, placement, spacing).
 */
export function LayoutPanel() {
  const modules = usePlayground((s) => s.layout.modules);
  const moveModule = usePlayground((s) => s.moveModule);
  const updateModule = usePlayground((s) => s.updateModule);
  const resetModules = usePlayground((s) => s.resetModules);
  return (
    <div>
      <ol className="grid gap-1">
        {modules.map((config, index) => (
          <li key={config.id} className="flex items-center gap-1 rounded-xl border border-line bg-surface px-2">
            <div className="min-w-0 flex-1">
              <ToggleControl label={MODULE_LABEL[config.id]} checked={config.visible} onChange={(visible) => updateModule(config.id, { visible })} />
            </div>
            <ModuleOptions config={config} />
            <button type="button" aria-label={`Move ${MODULE_LABEL[config.id]} up`} disabled={index === 0} onClick={() => moveModule(config.id, index - 1)} className="min-h-11 min-w-11 disabled:opacity-30">
              ↑
            </button>
            <button type="button" aria-label={`Move ${MODULE_LABEL[config.id]} down`} disabled={index === modules.length - 1} onClick={() => moveModule(config.id, index + 1)} className="min-h-11 min-w-11 disabled:opacity-30">
              ↓
            </button>
          </li>
        ))}
      </ol>
      <button type="button" onClick={resetModules} className="mt-2 min-h-11 text-sm text-muted">
        Reset layout
      </button>
    </div>
  );
}
