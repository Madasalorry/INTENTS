import { createContext, useContext, type ReactNode } from "react";
import { t as baseT, type CopyKey } from "@/lib/copy";

type Vars = Record<string, string | number>;
export type TFn = (key: CopyKey, vars?: Vars) => string;

export type CopyContextValue = {
  t: TFn;
  /** Playground only. When set, <T> renders editable text and reports edits here. */
  onEdit?: (key: CopyKey, template: string) => void;
};

const CopyContext = createContext<CopyContextValue>({ t: baseT });

export function CopyProvider({ value, children }: { value: CopyContextValue; children: ReactNode }) {
  return <CopyContext.Provider value={value}>{children}</CopyContext.Provider>;
}

/** The wording lookup for screens. Outside the playground this is `t` from copy.ts. */
export function useT(): TFn {
  return useContext(CopyContext).t;
}

/** Turn text the user typed back into a template by putting the `{name}` placeholders back. */
export function templatize(text: string, vars?: Vars): string {
  if (!vars) return text;
  let out = text;
  for (const [name, value] of Object.entries(vars)) {
    const raw = String(value);
    if (raw) out = out.split(raw).join(`{${name}}`);
  }
  return out;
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
