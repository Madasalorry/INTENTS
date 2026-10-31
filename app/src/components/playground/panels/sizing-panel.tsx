import { TOKEN_DEFS, formatToken, parseLength } from "@/lib/playground/tokens";
import { usePlayground } from "@/lib/playground/store";
import { SliderControl } from "../controls";

const GROUPS = ["type", "space", "radius", "size"] as const;

/**
 * CONTROLS AGENT owns this file. Starter: a slider for every numeric token. Replace with
 * grouped, labelled controls (dials, scales), per-module spacing and size, and RGB fine
 * tuning where it helps. The sidebar places this last: "RGB / size".
 */
export function SizingPanel() {
  const tokens = usePlayground((s) => s.theme.tokens);
  const setToken = usePlayground((s) => s.setToken);
  return (
    <div>
      {GROUPS.map((group) => (
        <div key={group} className="mb-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">{group}</h4>
          {TOKEN_DEFS.filter((def) => def.group === group && (def.kind === "length" || def.kind === "number" || def.kind === "weight")).map((def) => {
            const current = parseLength(tokens[def.name] ?? def.default) ?? parseLength(def.default) ?? 0;
            return (
              <SliderControl
                key={def.name}
                label={def.label}
                value={current}
                min={def.min ?? 0}
                max={def.max ?? 100}
                step={def.step ?? 1}
                unit={def.unit}
                onChange={(n) => setToken(def.name, formatToken(def, n))}
                onReset={() => setToken(def.name, def.default)}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}
