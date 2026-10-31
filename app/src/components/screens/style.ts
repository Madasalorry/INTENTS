/**
 * Shared class strings for the screens. Each design value reads a CSS variable and falls
 * back to the value the app has always used, so with no variables set (the live app) nothing
 * changes. The playground sets the variables. Names match the playground's token set.
 */
export const S = {
  /** Outer card: rounded, bordered, clipped. */
  card: "overflow-hidden rounded-[var(--radius-lg,1.5rem)] border border-line bg-surface",
  /** A padded card. */
  cardPad:
    "rounded-[var(--radius-lg,1.5rem)] border border-line bg-surface p-[var(--module-padding,1.25rem)]",
  /** Padding for a run of modules. */
  body: "flex flex-col gap-[var(--module-gap,0.75rem)] p-[var(--module-padding,1.25rem)]",
  input:
    "mt-1 min-h-11 w-full rounded-[var(--radius-md,1rem)] border border-line bg-surface px-3 text-ink",
  textarea:
    "min-h-20 w-full rounded-[var(--radius-md,1rem)] border border-line bg-surface px-3 py-2 text-ink",
  primary:
    "min-h-12 w-full rounded-[var(--radius-full,9999px)] bg-accent font-semibold text-accent-ink",
  secondary: "min-h-11 w-full rounded-[var(--radius-full,9999px)] border border-line",
  pillBase:
    "inline-flex items-center gap-1 rounded-[var(--radius-full,9999px)] px-[var(--badge-padding-x,0.75rem)] py-[var(--badge-padding-y,0.25rem)] type-sm",
  choice:
    "flex min-h-12 items-center justify-between rounded-[var(--radius-md,1rem)] border border-line px-4",
  note: "rounded-[var(--radius-md,1rem)] bg-surface px-4 py-3 type-sm",
  tabOn: "bg-ink text-bg",
  tabOff: "bg-surface text-ink",
  tab: "min-h-11 flex-1 rounded-[var(--radius-full,9999px)] capitalize",
  muted: "type-sm text-muted",
} as const;

/** The look classes for a badge-like module. */
export function lookClass(look: "text" | "pill" | "outline" | undefined, fallback: "text" | "pill") {
  const use = look ?? fallback;
  if (use === "pill") return `${S.pillBase} bg-bg text-ink`;
  if (use === "outline") return `${S.pillBase} border border-line text-ink`;
  return "type-sm text-muted";
}
