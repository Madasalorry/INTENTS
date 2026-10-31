import { useId, type ReactNode } from "react";

/**
 * Shared controls for the playground sidebar. CONTROLS AGENT owns this folder: keep these
 * exports and their props stable (other panels import them), and add Dial, Scale and any
 * further controls here. Every control must change the preview on every input event, show
 * its value, work with the keyboard, and have a touch target of at least 44 px.
 */

export function ControlRow({ label, value, children, hint }: { label: string; value?: ReactNode; children: ReactNode; hint?: string }) {
  return (
    <div className="grid gap-1 py-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold">{label}</span>
        {value != null && <span className="text-xs tabular-nums text-muted">{value}</span>}
      </div>
      {children}
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function SliderControl({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
  onReset,
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  onReset?: () => void;
  hint?: string;
}) {
  const id = useId();
  return (
    <ControlRow label={label} value={`${Math.round(value * 1000) / 1000}${unit}`} hint={hint}>
      <div className="flex items-center gap-2">
        <input
          id={id}
          aria-label={label}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          className="h-11 min-w-0 flex-1 accent-accent"
        />
        {onReset && (
          <button type="button" onClick={onReset} className="min-h-11 min-w-11 rounded-full text-xs text-muted hover:bg-bg" aria-label={`Reset ${label}`}>
            Reset
          </button>
        )}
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
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="h-6 w-11 cursor-pointer accent-accent"
        />
      </label>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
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
  return (
    <ControlRow label={label}>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            onClick={() => onChange(option.value)}
            className={`min-h-11 flex-1 rounded-full border border-line px-3 text-sm ${value === option.value ? "bg-ink text-bg" : "bg-surface"}`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </ControlRow>
  );
}
