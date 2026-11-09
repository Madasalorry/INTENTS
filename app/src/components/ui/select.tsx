import { Select as RadixSelect } from "radix-ui";
import { useId, type ReactNode } from "react";
import { S } from "@/components/screens/style";
import { usePortalContainer } from "./portal-context";

export type SelectOption = { value: string; label: string };

/**
 * Radix treats an empty value as "nothing chosen", but the app stores "" for "Skip".
 * Inside the Select, "" travels as this private value and is turned back before `onChange`.
 */
const EMPTY = "__intents_empty__";
const toRadix = (value: string) => (value === "" ? EMPTY : value);
const fromRadix = (value: string) => (value === EMPTY ? "" : value);

/**
 * A labelled dropdown (Radix Select), a drop-in for the native `<select>` in the screens:
 * same label style, same 44 px input box, and `value` / `onChange` work the same, including
 * "" for an option such as "Skip". The list opens below the box and scrolls when long.
 *
 * All wording comes in as props: `label` and each option's `label` (from `t("key")`).
 */
export function Select({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  /** Text, or `<T k="…" />` so the playground can edit it. */
  label: ReactNode;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const container = usePortalContainer();
  return (
    <div className="block type-sm text-muted">
      <label htmlFor={id}>{label}</label>
      <RadixSelect.Root
        value={toRadix(value)}
        onValueChange={(next) => onChange(fromRadix(next))}
        disabled={disabled}
      >
        <RadixSelect.Trigger
          id={id}
          className={`${S.input} flex items-center justify-between gap-2 text-left disabled:opacity-60`}
        >
          <span className="min-w-0 truncate">
            <RadixSelect.Value />
          </span>
          <RadixSelect.Icon aria-hidden className="shrink-0 text-muted">
            ▾
          </RadixSelect.Icon>
        </RadixSelect.Trigger>
        <RadixSelect.Portal container={container}>
          <RadixSelect.Content
            position="popper"
            sideOffset={4}
            collisionPadding={8}
            // Inside a container (the playground phone), keep the list within it.
            collisionBoundary={container ?? []}
            className="z-50 max-h-[min(20rem,var(--radix-select-content-available-height))] w-[var(--radix-select-trigger-width)] overflow-hidden rounded-[var(--radius-md,1rem)] border border-line bg-bg text-ink shadow-lg"
          >
            <RadixSelect.Viewport className="p-1">
              {options.map((option) => (
                <RadixSelect.Item
                  key={option.value || EMPTY}
                  value={toRadix(option.value)}
                  className="flex min-h-11 cursor-pointer select-none items-center justify-between gap-2 rounded-[var(--radius-sm,0.75rem)] px-3 outline-none data-[highlighted]:bg-surface data-[state=checked]:font-semibold"
                >
                  <RadixSelect.ItemText>{option.label}</RadixSelect.ItemText>
                  <RadixSelect.ItemIndicator aria-hidden className="text-accent">
                    ✓
                  </RadixSelect.ItemIndicator>
                </RadixSelect.Item>
              ))}
            </RadixSelect.Viewport>
          </RadixSelect.Content>
        </RadixSelect.Portal>
      </RadixSelect.Root>
    </div>
  );
}
