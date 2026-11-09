import { LIVE_PALETTE_ID } from "@/lib/live-design";
import { PALETTES } from "@/lib/playground/palettes";
import { usePlayground } from "@/lib/playground/store";
import { COLOR_TOKENS } from "@/lib/playground/tokens";
import { PresetSwitcher } from "./preset-switcher";
import { TierColorsButton } from "./tier-colors";
import { BackgroundEditor } from "./theme/background-editor";
import { ColourEditor } from "./theme/colour-editor";

const SWATCHES = [
  "--color-bg",
  "--color-surface",
  "--color-ink",
  "--color-muted",
  "--color-accent",
  "--color-line",
];

function Heading({ children }: { children: string }) {
  return (
    <h3 className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-muted first:mt-0">
      {children}
    </h3>
  );
}

/**
 * Colours and background: palettes, every colour token (hex, RGB, HSL, contrast), and the
 * background colour and image. Colour edits write straight to the store, which the preview
 * scope applies at once. Editing a colour after picking a palette marks it Custom.
 */
export function ThemePanel() {
  const tokens = usePlayground((s) => s.theme.tokens);
  const paletteId = usePlayground((s) => s.theme.paletteId);
  const setTokens = usePlayground((s) => s.setTokens);

  const basePaletteId = usePlayground((s) => s.theme.basePaletteId);

  const live = PALETTES.find((p) => p.id === LIVE_PALETTE_ID) ?? PALETTES[0];
  const base = PALETTES.find((p) => p.id === (paletteId ?? basePaletteId)) ?? PALETTES[0];
  const edit = (name: string, hex: string) => {
    if (tokens[name]?.toLowerCase() === hex.toLowerCase()) return;
    setTokens({ [name]: hex }, null);
  };
  const others = COLOR_TOKENS.filter((name) => name !== "--color-bg");

  return (
    <div>
      {/* Design Playground only */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted">Intent level colours</p>
        <TierColorsButton />
        <PresetSwitcher />
      </div>
      <Heading>Palettes</Heading>
      <div role="group" aria-label="Palettes" className="grid grid-cols-2 gap-2">
        {PALETTES.map((palette) => {
          const selected = palette.id === paletteId;
          return (
            <button
              key={palette.id}
              type="button"
              data-palette={palette.id}
              aria-pressed={selected}
              onClick={() => {
                setTokens(palette.colors, palette.id);
              }}
              className={`grid min-h-11 gap-2 rounded-xl border p-2 text-left text-sm ${selected ? "border-ink ring-2 ring-ink" : "border-line"}`}
            >
              <span aria-hidden className="flex overflow-hidden rounded-lg border border-line">
                {SWATCHES.map((name) => (
                  <span
                    key={name}
                    className="h-8 flex-1"
                    style={{ backgroundColor: palette.colors[name] }}
                  />
                ))}
              </span>
              <span className="font-semibold">{palette.name}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-xs text-muted">
          {paletteId ? `Palette: ${base.name}` : `Custom colours (started from ${base.name})`}
        </p>
        <button
          type="button"
          onClick={() => {
            setTokens(live.colors, live.id);
          }}
          className="min-h-11 rounded-full border border-line px-4 text-sm font-semibold"
        >
          Reset colours
        </button>
      </div>

      <Heading>Colours</Heading>
      <div className="grid gap-2">
        {others.map((name) => (
          <ColourEditor
            key={name}
            name={name}
            tokens={tokens}
            baseValue={base.colors[name]}
            baseName={base.name}
            onChange={edit}
          />
        ))}
      </div>

      <Heading>Background</Heading>
      <div className="grid gap-2">
        <ColourEditor
          name="--color-bg"
          tokens={tokens}
          baseValue={base.colors["--color-bg"]}
          baseName={base.name}
          onChange={edit}
        />
        <BackgroundEditor />
      </div>
    </div>
  );
}
