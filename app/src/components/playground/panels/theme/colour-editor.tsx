import { useId, useState } from "react";
import { hslToRgb, parseHex, rgbToHsl, toHex, type Hsl, type Rgb } from "@/lib/playground/color";
import { contrastChecksFor, formatRatio, normalizeHex } from "@/lib/playground/theme-logic";
import { TOKEN_BY_NAME } from "@/lib/playground/tokens";
import { SliderControl } from "../../controls";

export function PassChip({ pass, min }: { pass: boolean; min: number }) {
  const text = min === 3 ? (pass ? "3:1 pass" : "3:1 fail") : pass ? "AA pass" : "AA fail";
  return (
    <span
      className={`inline-flex min-h-6 items-center rounded-full px-2 text-xs font-semibold ${
        pass ? "bg-green-100 text-green-900" : "bg-red-100 text-red-900"
      }`}
    >
      {pass ? "✓ " : "✗ "}
      {text}
    </span>
  );
}

/** Hex text field: applies valid #abc or #aabbcc as you type, puts the old value back on blur if invalid. */
function HexInput({
  name,
  label,
  value,
  onValid,
}: {
  name: string;
  label: string;
  value: string;
  onValid: (hex: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const errorId = useId();
  const invalid = draft != null && normalizeHex(draft) == null;
  return (
    <div className="grid gap-1">
      <input
        data-token-hex={name}
        aria-label={`${label} hex`}
        aria-invalid={invalid}
        aria-describedby={invalid ? errorId : undefined}
        spellCheck={false}
        autoComplete="off"
        value={draft ?? value}
        onChange={(event) => {
          setDraft(event.target.value);
          const hex = normalizeHex(event.target.value);
          if (hex) onValid(hex);
        }}
        onBlur={() => setDraft(null)}
        className={`min-h-11 w-28 rounded-lg border bg-surface px-2 font-mono text-sm ${invalid ? "border-red-700" : "border-line"}`}
      />
      {invalid && (
        <p id={errorId} className="text-xs text-red-800">
          Use #abc or #aabbcc
        </p>
      )}
    </div>
  );
}

/**
 * One colour token: swatch and hex in the header, and when open a colour picker, hex field,
 * RGB and HSL sliders, contrast readout and a reset.
 */
export function ColourEditor({
  name,
  tokens,
  baseValue,
  baseName,
  onChange,
  defaultOpen = false,
}: {
  name: string;
  tokens: Record<string, string>;
  baseValue: string;
  baseName: string;
  onChange: (name: string, hex: string) => void;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  const label = TOKEN_BY_NAME[name].label;
  const value = tokens[name];
  const rgb: Rgb = parseHex(value) ?? { r: 0, g: 0, b: 0 };
  // Keep the HSL the person is dragging, so a hue slider does not jump when a grey rounds to hex.
  const [held, setHeld] = useState<Hsl>(() => rgbToHsl(rgb));
  const hsl = toHex(hslToRgb(held)) === value ? held : rgbToHsl(rgb);
  const checks = contrastChecksFor(name, tokens);
  const failing = checks.filter((check) => !check.pass).length;
  const setRgb = (patch: Partial<Rgb>) => onChange(name, toHex({ ...rgb, ...patch }));
  const setHsl = (patch: Partial<Hsl>) => {
    const next = { ...hsl, ...patch };
    setHeld(next);
    onChange(name, toHex(hslToRgb(next)));
  };
  const changed = value.toLowerCase() !== baseValue.toLowerCase();
  return (
    <section data-colour-token={name} className="rounded-xl border border-line">
      <h4>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left"
        >
          <span
            aria-hidden
            className="h-7 w-7 shrink-0 rounded-full border border-ink/30"
            style={{ backgroundColor: value }}
          />
          <span className="min-w-0 flex-1 text-sm font-semibold">{label}</span>
          {checks.length > 0 && (
            <span
              className={`text-xs font-semibold ${failing ? "text-red-800" : "text-green-800"}`}
            >
              {failing ? `${failing} to check` : "Passes"}
            </span>
          )}
          <span className="font-mono text-xs tabular-nums text-muted">{value}</span>
          <span aria-hidden className="w-4 text-center">
            {open ? "−" : "+"}
          </span>
        </button>
      </h4>
      {open && (
        <div id={panelId} className="grid gap-1 px-3 pb-3">
          <div className="flex flex-wrap items-start gap-2 py-1">
            <input
              aria-label={`${label} colour picker`}
              type="color"
              value={value}
              onChange={(event) => onChange(name, event.target.value)}
              className="h-11 w-14 cursor-pointer rounded-lg border border-line bg-surface"
            />
            <HexInput
              name={name}
              label={label}
              value={value}
              onValid={(hex) => onChange(name, hex)}
            />
            <button
              type="button"
              disabled={!changed}
              onClick={() => onChange(name, baseValue)}
              aria-label={`Reset ${label} to ${baseName}`}
              className="min-h-11 rounded-full border border-line px-3 text-sm disabled:opacity-40"
            >
              Reset
            </button>
          </div>
          <SliderControl
            label={`${label} red`}
            value={rgb.r}
            min={0}
            max={255}
            onChange={(r) => setRgb({ r })}
          />
          <SliderControl
            label={`${label} green`}
            value={rgb.g}
            min={0}
            max={255}
            onChange={(g) => setRgb({ g })}
          />
          <SliderControl
            label={`${label} blue`}
            value={rgb.b}
            min={0}
            max={255}
            onChange={(b) => setRgb({ b })}
          />
          <SliderControl
            label={`${label} hue`}
            value={Math.round(hsl.h)}
            min={0}
            max={360}
            unit="°"
            onChange={(h) => setHsl({ h })}
          />
          <SliderControl
            label={`${label} saturation`}
            value={Math.round(hsl.s)}
            min={0}
            max={100}
            unit="%"
            onChange={(s) => setHsl({ s })}
          />
          <SliderControl
            label={`${label} lightness`}
            value={Math.round(hsl.l)}
            min={0}
            max={100}
            unit="%"
            onChange={(l) => setHsl({ l })}
          />
          <div className="grid gap-1 pt-1" aria-label={`${label} contrast`}>
            {checks.length === 0 ? (
              <p className="text-xs text-muted">Decorative lines: no contrast rule.</p>
            ) : (
              checks.map((check) => (
                <div
                  key={check.label}
                  className="flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <span>{check.label}</span>
                  <span className="flex items-center gap-2">
                    <span className="tabular-nums text-muted">{formatRatio(check.ratio)}</span>
                    <PassChip pass={check.pass} min={check.min} />
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </section>
  );
}
