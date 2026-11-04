import { useState, type ReactNode } from "react";
import {
  TOKEN_BY_NAME,
  TOKEN_DEFS,
  formatToken,
  parseLength,
  type TokenDef,
} from "@/lib/playground/tokens";
import { parseHex, toHex, type Rgb } from "@/lib/playground/color";
import { usePlayground } from "@/lib/playground/store";
import {
  ControlButton,
  ControlRow,
  DialControl,
  ScaleControl,
  SliderControl,
  StepperControl,
} from "../controls";

type Kind = "slider" | "dial" | "stepper" | "weight";

type Group = {
  id: string;
  title: string;
  hint?: string;
  controls: { token: string; kind: Kind; step?: number }[];
};

/** Every length, number and weight token, grouped, with the control that suits it. */
const GROUPS: Group[] = [
  {
    id: "type-size",
    title: "Type size and line height",
    controls: [
      { token: "--font-size-base", kind: "slider" },
      { token: "--font-size-display", kind: "slider" },
      { token: "--line-height", kind: "dial" },
    ],
  },
  {
    id: "type-weight",
    title: "Font weight",
    controls: [
      { token: "--font-weight-base", kind: "weight" },
      { token: "--font-weight-display", kind: "weight" },
    ],
  },
  {
    id: "space-scale",
    title: "Spacing scale",
    controls: [
      { token: "--space-xs", kind: "slider" },
      { token: "--space-sm", kind: "slider" },
      { token: "--space-md", kind: "slider" },
      { token: "--space-lg", kind: "slider" },
    ],
  },
  {
    id: "space-layout",
    title: "Modules and page",
    controls: [
      { token: "--module-gap", kind: "stepper", step: 0.125 },
      { token: "--module-padding", kind: "stepper", step: 0.125 },
      { token: "--page-padding", kind: "stepper", step: 0.125 },
    ],
  },
  {
    id: "radius",
    title: "Corner radius",
    controls: [
      { token: "--radius-sm", kind: "dial" },
      { token: "--radius-md", kind: "dial" },
      { token: "--radius-lg", kind: "dial" },
    ],
  },
  {
    id: "size",
    title: "Photo and badges",
    controls: [
      { token: "--photo-height", kind: "slider" },
      { token: "--badge-padding-x", kind: "stepper", step: 0.125 },
      { token: "--badge-padding-y", kind: "stepper", step: 0.125 },
    ],
  },
  {
    id: "overlay",
    title: "Sheets and dialogs",
    hint: "How dark the screen goes behind them. Open one on the Kit screen to see it.",
    controls: [{ token: "--overlay-dim", kind: "slider" }],
  },
  {
    id: "motion",
    title: "Motion",
    hint: "How quickly the kit's switch moves. 0 turns it off. Toggle the switch on the Kit screen to see it. Reduced-motion settings still win.",
    controls: [{ token: "--motion-duration", kind: "slider", step: 0.05 }],
  },
];

const WEIGHTS = [
  { value: 300, label: "Light" },
  { value: 400, label: "Regular" },
  { value: 500, label: "Medium" },
  { value: 600, label: "Semi" },
  { value: 700, label: "Bold" },
];

/** The "full" radius: three presets instead of a number. */
const RADIUS_FULL = "--radius-full";
const FULL_PRESETS = [
  { value: "0px", label: "Square" },
  { value: "16px", label: "Rounded" },
  { value: "9999px", label: "Pill" },
];

/** The easing: a few presets instead of a number. */
const MOTION_EASE = "--motion-ease";
const EASE_PRESETS = [
  { value: "cubic-bezier(0.4, 0, 0.2, 1)", label: "Standard" },
  { value: "cubic-bezier(0, 0, 0.2, 1)", label: "Gentle" },
  { value: "cubic-bezier(0.65, 0, 0.35, 1)", label: "Soft" },
  { value: "linear", label: "Even" },
];

const ALL_TOKENS = [
  ...GROUPS.flatMap((g) => g.controls.map((c) => c.token)),
  RADIUS_FULL,
  MOTION_EASE,
];
const defaultsOf = (names: string[]) =>
  Object.fromEntries(names.map((name) => [name, TOKEN_BY_NAME[name].default]));

function numberOf(tokens: Record<string, string>, def: TokenDef): number {
  return parseLength(tokens[def.name] ?? def.default) ?? parseLength(def.default) ?? 0;
}

function GroupShell({
  title,
  hint,
  changed,
  onReset,
  children,
}: {
  title: string;
  hint?: string;
  changed: boolean;
  onReset: () => void;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="mb-3 rounded-2xl border border-line bg-surface px-3 pb-2 pt-1"
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">{title}</h4>
        <button
          type="button"
          onClick={onReset}
          disabled={!changed}
          aria-label={`Reset ${title}`}
          className="min-h-11 rounded-full px-2 text-xs font-semibold text-accent hover:underline disabled:cursor-default disabled:text-muted disabled:no-underline disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Reset group
        </button>
      </div>
      {hint && <p className="text-xs text-muted">{hint}</p>}
      {children}
    </section>
  );
}

/** Pick any colour token, then fine-tune it with red, green and blue sliders. */
function ColourFineTune() {
  const tokens = usePlayground((s) => s.theme.tokens);
  const setToken = usePlayground((s) => s.setToken);
  const colours = TOKEN_DEFS.filter((def) => def.kind === "color");
  const [name, setName] = useState(colours[0]?.name ?? "--color-accent");
  const def = TOKEN_BY_NAME[name];
  const rgb: Rgb = parseHex(tokens[name] ?? "") ?? parseHex(def.default) ?? { r: 0, g: 0, b: 0 };
  const base = parseHex(def.default) ?? rgb;
  const hex = toHex(rgb);
  const channels = [
    { key: "r", label: "Red" },
    { key: "g", label: "Green" },
    { key: "b", label: "Blue" },
  ] as const;
  return (
    <section
      aria-label="Fine-tune a colour"
      className="mb-3 rounded-2xl border border-line bg-surface px-3 pb-2 pt-2"
    >
      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">
        Fine-tune a colour
      </h4>
      <ControlRow label="Colour" token={name} value={hex.toUpperCase()}>
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className="h-11 w-11 shrink-0 rounded-xl border border-line"
            style={{ background: hex }}
          />
          <select
            aria-label="Colour to fine-tune"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface px-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {colours.map((colour) => (
              <option key={colour.name} value={colour.name}>
                {colour.label}
              </option>
            ))}
          </select>
        </div>
      </ControlRow>
      {channels.map(({ key, label }) => (
        <SliderControl
          key={key}
          label={`${label} (${name.replace("--color-", "")})`}
          value={rgb[key]}
          min={0}
          max={255}
          step={1}
          defaultValue={base[key]}
          onChange={(n) => setToken(name, toHex({ ...rgb, [key]: n }))}
          onReset={() => setToken(name, toHex({ ...rgb, [key]: base[key] }))}
        />
      ))}
      <ControlButton onClick={() => setToken(name, def.default)} disabled={hex === toHex(base)}>
        Reset {def.label}
      </ControlButton>
    </section>
  );
}

export function SizingPanel() {
  const tokens = usePlayground((s) => s.theme.tokens);
  const setToken = usePlayground((s) => s.setToken);
  const setTokens = usePlayground((s) => s.setTokens);

  const isChanged = (names: string[]) =>
    names.some(
      (name) => (tokens[name] ?? TOKEN_BY_NAME[name].default) !== TOKEN_BY_NAME[name].default,
    );
  const fullNow = tokens[RADIUS_FULL] ?? TOKEN_BY_NAME[RADIUS_FULL].default;

  const renderControl = (spec: Group["controls"][number]) => {
    const def = TOKEN_BY_NAME[spec.token];
    const value = numberOf(tokens, def);
    const fallback = numberOf({}, def);
    const common = {
      label: def.label,
      token: def.name,
      value,
      min: def.min ?? 0,
      max: def.max ?? 100,
      step: spec.step ?? def.step ?? 1,
      unit: def.unit ?? "",
      defaultValue: fallback,
      onChange: (n: number) => setToken(def.name, formatToken(def, n)),
      onReset: () => setToken(def.name, def.default),
    };
    switch (spec.kind) {
      case "dial":
        return <DialControl key={def.name} {...common} />;
      case "stepper":
        return <StepperControl key={def.name} {...common} />;
      case "weight":
        return (
          <ScaleControl
            key={def.name}
            label={def.label}
            token={def.name}
            value={value}
            options={WEIGHTS}
            onChange={(n) => setToken(def.name, formatToken(def, n))}
            onReset={() => setToken(def.name, def.default)}
          />
        );
      default:
        return <SliderControl key={def.name} {...common} />;
    }
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs text-muted">Every change shows in the preview as you make it.</p>
        <ControlButton
          onClick={() => setTokens(defaultsOf(ALL_TOKENS))}
          disabled={!isChanged(ALL_TOKENS)}
        >
          Reset all sizes
        </ControlButton>
      </div>
      {GROUPS.map((group) => {
        const names = group.controls.map((c) => c.token);
        const withFull = group.id === "radius";
        const withEase = group.id === "motion";
        const groupNames = withFull
          ? [...names, RADIUS_FULL]
          : withEase
            ? [...names, MOTION_EASE]
            : names;
        return (
          <GroupShell
            key={group.id}
            title={group.title}
            hint={group.hint}
            changed={isChanged(groupNames)}
            onReset={() => setTokens(defaultsOf(groupNames))}
          >
            {group.controls.map(renderControl)}
            {withFull && (
              <ScaleControl
                label="Radius full (pills)"
                token={RADIUS_FULL}
                value={fullNow}
                options={FULL_PRESETS}
                onChange={(v) => setToken(RADIUS_FULL, v)}
                onReset={() => setToken(RADIUS_FULL, TOKEN_BY_NAME[RADIUS_FULL].default)}
              />
            )}
            {withEase && (
              <ScaleControl
                label="Easing"
                token={MOTION_EASE}
                value={tokens[MOTION_EASE] ?? TOKEN_BY_NAME[MOTION_EASE].default}
                options={EASE_PRESETS}
                onChange={(v) => setToken(MOTION_EASE, v)}
                onReset={() => setToken(MOTION_EASE, TOKEN_BY_NAME[MOTION_EASE].default)}
              />
            )}
          </GroupShell>
        );
      })}
      <ColourFineTune />
    </div>
  );
}
