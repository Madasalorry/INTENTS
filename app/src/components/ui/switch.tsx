import { Switch as RadixSwitch } from "radix-ui";
import { useId } from "react";

/**
 * An on/off setting (Radix Switch) in a full-width row. The whole row is the touch target
 * (at least 48 px tall), and the label and hint are read out with the switch.
 *
 * Only for settings that already exist: a new setting needs a product decision first.
 * All wording comes in as props (from `t("key")`).
 */
export function Switch({
  label,
  hint,
  checked,
  onCheckedChange,
  disabled,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className="flex min-h-12 items-center justify-between gap-4">
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer py-2">
        <span className="block">{label}</span>
        {/* Tapping the hint toggles too. It is hidden from the name and read once, as the
            switch's description (aria-describedby still reads hidden text). */}
        {hint && (
          <span id={hintId} aria-hidden className="block type-sm text-muted">
            {hint}
          </span>
        )}
      </label>
      <RadixSwitch.Root
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-describedby={hint ? hintId : undefined}
        className="relative inline-flex h-8 before:absolute before:-inset-2 before:content-[''] w-[3.25rem] shrink-0 cursor-pointer items-center rounded-full border border-line bg-bg transition-colors data-[state=checked]:border-accent data-[state=checked]:bg-accent disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none"
      >
        <RadixSwitch.Thumb className="block size-6 translate-x-[3px] rounded-full bg-muted transition-transform data-[state=checked]:translate-x-[23px] data-[state=checked]:bg-accent-ink motion-reduce:transition-none" />
      </RadixSwitch.Root>
    </div>
  );
}
