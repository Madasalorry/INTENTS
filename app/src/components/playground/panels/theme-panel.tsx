import { COLOR_TOKENS, TOKEN_BY_NAME } from "@/lib/playground/tokens";
import { PALETTES } from "@/lib/playground/palettes";
import { usePlayground } from "@/lib/playground/store";
import { ControlRow } from "../controls";

/**
 * THEME AGENT owns this file, lib/playground/palettes.ts, color.ts and any background-image
 * helpers. Starter: one colour picker plus hex field per colour token and a palette list.
 * Replace with RGB and HSL sliders and hex inputs for every colour, background image upload
 * and fit controls, and 4–6 palettes.
 */
export function ThemePanel() {
  const tokens = usePlayground((s) => s.theme.tokens);
  const paletteId = usePlayground((s) => s.theme.paletteId);
  const setToken = usePlayground((s) => s.setToken);
  const setTokens = usePlayground((s) => s.setTokens);
  return (
    <div>
      <ControlRow label="Palette">
        <select
          value={paletteId ?? ""}
          onChange={(event) => {
            const palette = PALETTES.find((item) => item.id === event.target.value);
            if (palette) setTokens(palette.colors, palette.id);
          }}
          className="min-h-11 rounded-xl border border-line bg-surface px-3"
        >
          {paletteId == null && <option value="">Custom</option>}
          {PALETTES.map((palette) => (
            <option key={palette.id} value={palette.id}>
              {palette.name}
            </option>
          ))}
        </select>
      </ControlRow>
      {COLOR_TOKENS.map((name) => (
        <ControlRow key={name} label={TOKEN_BY_NAME[name].label} value={tokens[name]}>
          <div className="flex items-center gap-2">
            <input aria-label={`${TOKEN_BY_NAME[name].label} colour`} type="color" value={tokens[name]} onChange={(event) => setToken(name, event.target.value)} className="h-11 w-14 cursor-pointer rounded-lg border border-line bg-surface" />
            <input aria-label={`${TOKEN_BY_NAME[name].label} hex`} value={tokens[name]} onChange={(event) => setToken(name, event.target.value)} className="min-h-11 w-28 rounded-lg border border-line bg-surface px-2 font-mono text-sm" />
          </div>
        </ControlRow>
      ))}
    </div>
  );
}
