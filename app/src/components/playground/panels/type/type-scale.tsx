import type { CSSProperties } from "react";
import { usePlayground } from "@/lib/playground/store";
import { DEFAULT_TOKENS, parseLength } from "@/lib/playground/tokens";

/** The scale as src/styles.css defines it: factor times --font-size-base or --font-size-display. */
export const SCALE = [
  { name: "xs", cls: "type-xs", of: "base", factor: 0.75 },
  { name: "sm", cls: "type-sm", of: "base", factor: 0.875 },
  { name: "base", cls: "", of: "base", factor: 1 },
  { name: "lg", cls: "type-lg", of: "base", factor: 1.125 },
  { name: "2xl", cls: "type-2xl", of: "display", factor: 0.8 },
  { name: "3xl", cls: "type-3xl", of: "display", factor: 1 },
  { name: "4xl", cls: "type-4xl", of: "display", factor: 1.2 },
  { name: "5xl", cls: "type-5xl", of: "display", factor: 1.6 },
] as const;

/** Live readout of the type scale. The specimens use the real type-* utilities. */
export function TypeScale() {
  const tokens = usePlayground((s) => s.theme.tokens);
  const get = (name: string) => tokens[name] ?? DEFAULT_TOKENS[name];
  const base = parseLength(get("--font-size-base")) ?? 1;
  const display = parseLength(get("--font-size-display")) ?? 2;
  // The sidebar sits outside the preview scope, so hand the type tokens to the specimens here.
  const vars = {
    "--font-size-base": get("--font-size-base"),
    "--font-size-display": get("--font-size-display"),
  } as CSSProperties;
  return (
    <section aria-label="Type scale" className="grid gap-1 border-t border-line pt-2">
      <h3 className="text-sm font-semibold">Type scale</h3>
      <ul style={vars} className="grid gap-0.5" data-testid="type-scale">
        {SCALE.map((step) => {
          const rem = (step.of === "base" ? base : display) * step.factor;
          const isDisplay = step.of === "display";
          return (
            <li
              key={step.name}
              className="grid grid-cols-[3.5rem_1fr] items-baseline gap-2 border-b border-line/60 py-1"
            >
              <span className="text-xs tabular-nums text-muted">
                {step.name}
                <br />
                {Math.round(rem * 1600) / 100}px
              </span>
              <span
                data-scale={step.name}
                className={`${step.cls} min-w-0 truncate`}
                style={{
                  fontSize: step.name === "base" ? "var(--font-size-base)" : undefined,
                  fontFamily: get(isDisplay ? "--font-display" : "--font-sans"),
                  fontWeight: get(isDisplay ? "--font-weight-display" : "--font-weight-base"),
                }}
              >
                Looking for
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
