import { createContext, useContext } from "react";
import { t as baseT, type CopyKey } from "@/lib/copy";

export type Vars = Record<string, string | number>;
export type TFn = (key: CopyKey, vars?: Vars) => string;

export type CopyContextValue = {
  t: TFn;
  /** Playground only. When set, <T> renders editable text and reports edits here. */
  onEdit?: (key: CopyKey, template: string) => void;
};

export const CopyContext = createContext<CopyContextValue>({ t: baseT });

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
