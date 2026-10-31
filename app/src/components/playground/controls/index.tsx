import {
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

/**
 * Shared controls for the playground sidebar. CONTROLS AGENT owns this folder: keep these
 * exports and their props stable (other panels import them). Every control changes the
 * preview on every input event, shows its value, works with the keyboard, has a touch target
 * of at least 44 px, an accessible name and a visible focus ring.
 */

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const BUTTON = `inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-line bg-surface px-3 text-sm font-semibold text-ink hover:bg-bg disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS}`;

const round = (n: number) => Math.round(n * 10000) / 10000;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** "1.25rem" becomes "1.25rem · 20px" so rem values are easy to picture. */
function readout(value: number, unit: string): string {
  const text = `${round(value)}${unit}`;
  return unit === "rem" ? `${text} · ${round(value * 16)}px` : text;
}

export function ControlRow({
  label,
  value,
  children,
  hint,
  token,
  action,
}: {
  label: string;
  value?: ReactNode;
  children: ReactNode;
  hint?: string;
  /** The CSS variable this control writes, shown small and muted. */
  token?: string;
  /** Shown at the right of the header, after the value (for example a Reset button). */
  action?: ReactNode;
}) {
  return (
    <div className="grid gap-1 py-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0">
          <span className="block text-sm font-semibold">{label}</span>
          {token && (
            <span className="block truncate font-mono text-[11px] leading-tight text-muted">
              {token}
            </span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {value != null && <span className="text-sm tabular-nums text-ink">{value}</span>}
          {action}
        </span>
      </div>
      {children}
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

function ResetButton({
  label,
  onReset,
  disabled,
}: {
  label: string;
  onReset: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onReset}
      disabled={disabled}
      aria-label={`Reset ${label}`}
      title={`Reset ${label} to its default`}
      className={`min-h-11 min-w-11 rounded-full px-2 text-xs font-semibold text-accent underline-offset-2 hover:underline disabled:cursor-default disabled:text-muted disabled:no-underline disabled:opacity-60 ${FOCUS}`}
    >
      Reset
    </button>
  );
}

/** The typed value next to a control. Applies every valid keystroke at once. */
function NumberField({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
  disabled,
  className = "w-24",
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
  disabled?: boolean;
  className?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const bump = (direction: 1 | -1, big: boolean) => {
    setDraft(null);
    onChange(round(clamp(value + direction * step * (big ? 10 : 1), min, max)));
  };
  return (
    <span className={`relative inline-flex shrink-0 ${className}`}>
      <input
        type="number"
        inputMode="decimal"
        aria-label={`${label} value`}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        value={draft ?? String(round(value))}
        onChange={(event) => {
          setDraft(event.target.value);
          const n = event.target.valueAsNumber;
          if (Number.isFinite(n) && n >= min && n <= max) onChange(n);
        }}
        onBlur={() => {
          if (draft == null) return;
          const n = Number(draft);
          setDraft(null);
          if (draft.trim() !== "" && Number.isFinite(n)) onChange(round(clamp(n, min, max)));
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            bump(event.key === "ArrowUp" ? 1 : -1, event.shiftKey);
          } else if (event.key === "Enter") {
            event.currentTarget.blur();
          }
        }}
        className={`min-h-11 w-full rounded-xl border border-line bg-surface py-1 pl-2 text-right text-sm tabular-nums text-ink [appearance:textfield] disabled:opacity-50 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${unit ? "pr-9" : "pr-2"} ${FOCUS}`}
      />
      {unit && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-xs text-muted"
        >
          {unit}
        </span>
      )}
    </span>
  );
}

type NumericProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  onReset?: () => void;
  /** When given, Reset is disabled while the value equals it. */
  defaultValue?: number;
  hint?: string;
  token?: string;
  disabled?: boolean;
};

function resetFor(props: NumericProps): ReactNode {
  if (!props.onReset) return undefined;
  const atDefault = props.defaultValue != null && Math.abs(props.defaultValue - props.value) < 1e-6;
  return <ResetButton label={props.label} onReset={props.onReset} disabled={atDefault} />;
}

export function SliderControl(props: NumericProps) {
  const { label, value, min, max, step = 1, unit = "", onChange, hint, token, disabled } = props;
  const id = useId();
  return (
    <ControlRow
      label={label}
      value={readout(value, unit)}
      hint={hint}
      token={token}
      action={resetFor(props)}
    >
      <div className="flex items-center gap-2">
        <input
          id={id}
          aria-label={label}
          type="range"
          min={min}
          max={max}
          step={step}
          value={clamp(value, min, max)}
          disabled={disabled}
          onChange={(event) => onChange(Number(event.target.value))}
          onKeyDown={(event) => {
            // Shift plus an arrow key moves ten steps at a time.
            if (!event.shiftKey) return;
            const up = event.key === "ArrowUp" || event.key === "ArrowRight";
            const down = event.key === "ArrowDown" || event.key === "ArrowLeft";
            if (!up && !down) return;
            event.preventDefault();
            onChange(round(clamp(value + (up ? 1 : -1) * step * 10, min, max)));
          }}
          className={`h-11 min-w-0 flex-1 accent-accent disabled:opacity-50 ${FOCUS}`}
        />
        <NumberField
          label={label}
          value={value}
          min={min}
          max={max}
          step={step}
          unit={unit}
          onChange={onChange}
          disabled={disabled}
        />
      </div>
    </ControlRow>
  );
}

export function ToggleControl({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  hint?: string;
}) {
  return (
    <div className="py-1">
      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
        <span className="text-sm font-semibold">{label}</span>
        <span className="flex shrink-0 items-center gap-2">
          <span aria-hidden className="w-7 text-right text-xs font-semibold text-muted">
            {checked ? "On" : "Off"}
          </span>
          <input
            type="checkbox"
            role="switch"
            aria-checked={checked}
            checked={checked}
            onChange={(event) => onChange(event.target.checked)}
            className="peer sr-only"
          />
          <span
            aria-hidden
            className={`relative inline-block h-7 w-12 rounded-full border transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent ${checked ? "border-accent bg-accent" : "border-line bg-bg"}`}
          >
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full shadow transition-all ${checked ? "left-[1.625rem] bg-accent-ink" : "left-0.5 bg-muted"}`}
            />
          </span>
        </span>
      </label>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

/** Arrow-key navigation for a row of radio buttons: one tab stop, arrows move and select. */
function useRadioNav(count: number, active: number, select: (index: number) => void) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const stop = active < 0 ? 0 : active;
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const from = index;
    let next = -1;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (from + 1) % count;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp")
      next = (from - 1 + count) % count;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = count - 1;
    if (next < 0) return;
    event.preventDefault();
    select(next);
    refs.current[next]?.focus();
  };
  return { refs, onKeyDown, tabIndexFor: (index: number) => (index === stop ? 0 : -1) };
}

export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const active = options.findIndex((option) => option.value === value);
  const nav = useRadioNav(options.length, active, (index) => onChange(options[index].value));
  return (
    <ControlRow label={label}>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1">
        {options.map((option, index) => (
          <button
            key={option.value}
            ref={(node) => {
              nav.refs.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            tabIndex={nav.tabIndexFor(index)}
            onKeyDown={(event) => nav.onKeyDown(event, index)}
            onClick={() => onChange(option.value)}
            className={`min-h-11 flex-1 rounded-full border px-3 text-sm ${FOCUS} ${value === option.value ? "border-ink bg-ink font-semibold text-bg" : "border-line bg-surface hover:bg-bg"}`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </ControlRow>
  );
}

const SWEEP_START = -135;
const SWEEP = 270;

/** A rotary knob. Drag it round, or focus it and use the arrow keys (shift for big steps). */
export function DialControl(props: NumericProps) {
  const { label, value, min, max, step = 1, unit = "", onChange, hint, token, disabled } = props;
  const dragging = useRef(false);
  const knob = useRef<HTMLDivElement>(null);
  const span = max - min || 1;
  const fraction = clamp((value - min) / span, 0, 1);
  const angle = SWEEP_START + fraction * SWEEP;
  const snap = (n: number) => round(clamp(Math.round((n - min) / step) * step + min, min, max));

  const fromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const rect = knob.current?.getBoundingClientRect();
    if (!rect) return;
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    if (Math.hypot(dx, dy) < 4) return;
    const degrees = (Math.atan2(dx, -dy) * 180) / Math.PI;
    if (degrees > SWEEP / 2 || degrees < -SWEEP / 2) {
      // In the gap at the bottom of the dial: stay on whichever end is nearer.
      onChange(fraction > 0.5 ? max : min);
      return;
    }
    onChange(snap(min + ((degrees - SWEEP_START) / SWEEP) * span));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const big = event.shiftKey ? 10 : 1;
    let next: number | null = null;
    if (event.key === "ArrowUp" || event.key === "ArrowRight") next = value + step * big;
    else if (event.key === "ArrowDown" || event.key === "ArrowLeft") next = value - step * big;
    else if (event.key === "PageUp") next = value + step * 10;
    else if (event.key === "PageDown") next = value - step * 10;
    else if (event.key === "Home") next = min;
    else if (event.key === "End") next = max;
    if (next == null) return;
    event.preventDefault();
    onChange(round(clamp(next, min, max)));
  };

  return (
    <ControlRow
      label={label}
      value={readout(value, unit)}
      hint={hint}
      token={token}
      action={resetFor(props)}
    >
      <div className="flex items-center gap-4">
        <div
          ref={knob}
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={label}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={round(value)}
          aria-valuetext={readout(value, unit)}
          aria-disabled={disabled || undefined}
          onKeyDown={onKeyDown}
          onPointerDown={(event) => {
            if (disabled) return;
            dragging.current = true;
            event.currentTarget.setPointerCapture(event.pointerId);
            fromPointer(event);
          }}
          onPointerMove={(event) => {
            if (dragging.current) fromPointer(event);
          }}
          onPointerUp={() => {
            dragging.current = false;
          }}
          onPointerCancel={() => {
            dragging.current = false;
          }}
          style={{ touchAction: "none" }}
          className={`relative h-14 w-14 shrink-0 cursor-grab select-none rounded-full border-2 border-line bg-surface shadow-inner active:cursor-grabbing ${FOCUS}`}
        >
          <span
            aria-hidden
            className="absolute inset-1 rounded-full"
            style={{ transform: `rotate(${angle}deg)` }}
          >
            <span className="absolute left-1/2 top-0.5 h-4 w-1 -translate-x-1/2 rounded-full bg-accent" />
          </span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <NumberField
            label={label}
            value={value}
            min={min}
            max={max}
            step={step}
            unit={unit}
            onChange={onChange}
            disabled={disabled}
            className="w-28"
          />
          <span className="text-[11px] text-muted">
            {round(min)}
            {unit} to {round(max)}
            {unit}
          </span>
        </div>
      </div>
    </ControlRow>
  );
}

/** A stepped scale with labelled ticks, such as 0.75x to 1.5x or xs to xl. */
export function ScaleControl<T extends string | number>({
  label,
  value,
  options,
  onChange,
  onReset,
  hint,
  token,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  onReset?: () => void;
  hint?: string;
  token?: string;
}) {
  const same = (a: T, b: T) =>
    typeof a === "number" && typeof b === "number" ? Math.abs(a - b) < 1e-6 : a === b;
  const active = options.findIndex((option) => same(option.value, value));
  const nav = useRadioNav(options.length, active, (index) => onChange(options[index].value));
  return (
    <ControlRow
      label={label}
      value={active >= 0 ? options[active].label : `${value} (custom)`}
      hint={hint}
      token={token}
      action={onReset ? <ResetButton label={label} onReset={onReset} /> : undefined}
    >
      <div role="radiogroup" aria-label={label} className="relative flex">
        <span
          aria-hidden
          className="absolute inset-x-5 top-[1.375rem] h-0.5 -translate-y-1/2 bg-line"
        />
        {options.map((option, index) => {
          const selected = index === active;
          return (
            <button
              key={String(option.value)}
              ref={(node) => {
                nav.refs.current[index] = node;
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={option.label}
              tabIndex={nav.tabIndexFor(index)}
              onKeyDown={(event) => nav.onKeyDown(event, index)}
              onClick={() => onChange(option.value)}
              className={`relative flex min-h-11 min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl pt-3 ${FOCUS}`}
            >
              <span aria-hidden className="flex h-5 items-center">
                <span
                  className={`block rounded-full border-2 transition-all ${selected ? "h-5 w-5 border-accent bg-accent" : "h-3.5 w-3.5 border-muted bg-surface"}`}
                />
              </span>
              <span
                aria-hidden
                className={`text-[11px] leading-tight ${selected ? "font-bold text-ink" : "text-muted"}`}
              >
                {option.label}
              </span>
            </button>
          );
        })}
      </div>
    </ControlRow>
  );
}

/** Minus and plus buttons (44 px each) around a typed value. Shift-click moves ten steps. */
export function StepperControl(props: NumericProps) {
  const { label, value, min, max, step = 1, unit = "", onChange, hint, token, disabled } = props;
  const move = (direction: 1 | -1, big: boolean) =>
    onChange(round(clamp(value + direction * step * (big ? 10 : 1), min, max)));
  return (
    <ControlRow
      label={label}
      value={readout(value, unit)}
      hint={hint}
      token={token}
      action={resetFor(props)}
    >
      <div role="group" aria-label={label} className="flex items-center gap-2">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          disabled={disabled || value <= min}
          onClick={(event) => move(-1, event.shiftKey)}
          className={`${BUTTON} w-11 text-lg`}
        >
          −
        </button>
        <NumberField
          label={label}
          value={value}
          min={min}
          max={max}
          step={step}
          unit={unit}
          onChange={onChange}
          disabled={disabled}
          className="min-w-0 flex-1"
        />
        <button
          type="button"
          aria-label={`Increase ${label}`}
          disabled={disabled || value >= max}
          onClick={(event) => move(1, event.shiftKey)}
          className={`${BUTTON} w-11 text-lg`}
        >
          +
        </button>
      </div>
    </ControlRow>
  );
}

/** A plain button in the same style as the controls (for group resets and similar). */
export function ControlButton({
  children,
  onClick,
  disabled,
  ariaLabel,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className={BUTTON}
    >
      {children}
    </button>
  );
}
