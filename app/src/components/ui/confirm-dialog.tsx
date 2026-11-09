import { AlertDialog } from "radix-ui";
import { S } from "@/components/screens/style";
import {
  SAFE_BOTTOM,
  useOverlayPosition,
  usePortalContainer,
  useReturnFocus,
} from "./portal-context";

/**
 * A plain yes/no check before an action that can't be undone (Radix AlertDialog), such as
 * Block. Cancel has focus when it opens, so a stray tap or Enter does nothing. Tapping outside
 * does not close it; Escape and Cancel do. No timers, no pressure: say what happens, plainly.
 *
 * All wording comes in as props (from `t("key")`).
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  /** Runs when the confirm button is pressed; the dialog then closes. */
  onConfirm: () => void;
}) {
  const container = usePortalContainer();
  const position = useOverlayPosition();
  const returnFocus = useReturnFocus(open);
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal container={container}>
        <AlertDialog.Overlay className={`${position} inset-0 z-50 overlay-dim kit-fade`} />
        <AlertDialog.Content
          onCloseAutoFocus={returnFocus}
          className={`${position} inset-x-0 bottom-0 z-50 kit-rise mx-auto flex max-h-[85%] w-full max-w-md flex-col gap-3 overflow-y-auto overscroll-contain rounded-t-[var(--radius-lg,1.5rem)] border-t border-line bg-surface px-[var(--module-padding,1.25rem)] pt-5 text-ink focus:outline-none`}
          style={{ paddingBottom: `calc(1rem + ${SAFE_BOTTOM})` }}
        >
          <AlertDialog.Title className="font-display type-2xl">{title}</AlertDialog.Title>
          <AlertDialog.Description className="type-sm text-muted">{body}</AlertDialog.Description>
          <div className="mt-2 flex flex-col gap-2">
            <AlertDialog.Action className={S.primary} onClick={onConfirm}>
              {confirmLabel}
            </AlertDialog.Action>
            <AlertDialog.Cancel className={S.secondary}>{cancelLabel}</AlertDialog.Cancel>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
