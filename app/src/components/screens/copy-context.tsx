import { useContext, type ReactNode } from "react";
import type { CopyKey } from "@/lib/copy";
import { CopyContext, templatize, type CopyContextValue, type Vars } from "./copy-hooks";

export type { CopyContextValue, TFn } from "./copy-hooks";

export function CopyProvider({ value, children }: { value: CopyContextValue; children: ReactNode }) {
  return <CopyContext.Provider value={value}>{children}</CopyContext.Provider>;
}

/**
 * A piece of on-screen wording. Outside the playground it renders plain text, so the
 * live screens are unchanged. In the playground it is click-to-edit.
 */
export function T({ k, vars }: { k: CopyKey; vars?: Vars }) {
  const { t, onEdit } = useContext(CopyContext);
  const text = t(k, vars);
  if (!onEdit) return <>{text}</>;
  return (
    <span
      data-copy-key={k}
      contentEditable
      suppressContentEditableWarning
      spellCheck={false}
      className="cursor-text rounded-sm outline-dashed outline-1 outline-offset-2 outline-transparent hover:outline-accent focus:outline-accent"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
      onBlur={(event) => {
        const next = event.currentTarget.textContent ?? "";
        if (next !== text) onEdit(k, templatize(next, vars));
      }}
    >
      {text}
    </span>
  );
}
