import { Dialog } from "radix-ui";
import type { ReactNode } from "react";
import {
  SAFE_BOTTOM,
  useOverlayPosition,
  usePortalContainer,
  useReturnFocus,
} from "./portal-context";

/**
 * A bottom sheet (Radix Dialog). Opens from the bottom, within thumb reach, and clears the
 * home indicator. Tapping outside or pressing Escape closes it. It never grows past 85% of
 * the screen, and scrolls inside itself on short screens.
 *
 * All wording comes in as props (from `t("key")`). Use `SheetClose` around a button to close
 * it from inside, for example a "Not now" button.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Required: screen readers announce it when the sheet opens. */
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const container = usePortalContainer();
  const position = useOverlayPosition();
  const returnFocus = useReturnFocus(open);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal container={container}>
        <Dialog.Overlay className={`${position} inset-0 z-50 overlay-dim kit-fade`} />
        <Dialog.Content
          onCloseAutoFocus={returnFocus}
          // With no description, say so, so Radix doesn't point at a missing element.
          {...(description ? {} : { "aria-describedby": undefined })}
          className={`${position} inset-x-0 bottom-0 z-50 kit-rise mx-auto flex max-h-[85%] w-full max-w-md flex-col gap-3 overflow-y-auto overscroll-contain rounded-t-[var(--radius-lg,1.5rem)] border-t border-line bg-surface px-[var(--module-padding,1.25rem)] pt-3 text-ink focus:outline-none`}
          style={{ paddingBottom: `calc(1rem + ${SAFE_BOTTOM})` }}
        >
          <div aria-hidden className="mx-auto h-1 w-10 shrink-0 rounded-full bg-line" />
          <Dialog.Title className="font-display type-2xl">{title}</Dialog.Title>
          {description && (
            <Dialog.Description className="type-sm text-muted">{description}</Dialog.Description>
          )}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Wrap one button to make it close the sheet. */
export function SheetClose({ children }: { children: ReactNode }) {
  return <Dialog.Close asChild>{children}</Dialog.Close>;
}
