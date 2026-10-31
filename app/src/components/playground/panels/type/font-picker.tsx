import { useEffect, useState } from "react";
import {
  FONT_TOKEN,
  WEIGHT_TOKEN,
  findFont,
  fontsFor,
  isFontUsable,
  loadFont,
  nearestWeight,
  primaryFamily,
  type FontRole,
} from "@/lib/playground/fonts";
import { TOKEN_BY_NAME } from "@/lib/playground/tokens";
import { usePlayground } from "@/lib/playground/store";
import { ControlRow, SegmentedControl } from "../../controls";

const ROLE_LABEL: Record<FontRole, string> = {
  body: "Body font",
  display: "Display font (headings)",
};
const SAMPLE: Record<FontRole, string> = {
  body: "Quiet interest, no pressure. They only see a simple badge.",
  display: "Who are you looking for?",
};
const CUSTOM = "__custom";

/** One font role: a picker, a live specimen, and a weight selector limited to what the font offers. */
export function FontPicker({ role }: { role: FontRole }) {
  const fontToken = FONT_TOKEN[role];
  const weightToken = WEIGHT_TOKEN[role];
  const stack = usePlayground((s) => s.theme.tokens[fontToken]) ?? TOKEN_BY_NAME[fontToken].default;
  const weightValue = usePlayground((s) => s.theme.tokens[weightToken]) ?? "400";
  const setToken = usePlayground((s) => s.setToken);
  const options = fontsFor(role);
  const current = findFont(role, stack);
  const weight = Number(weightValue) || 400;
  const weights = current?.weights ?? [300, 400, 500, 600, 700];
  const [usable, setUsable] = useState(true);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void isFontUsable(current, weight).then((ok) => {
        if (active) setUsable(ok);
      });
    }, 400);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [current, weight]);

  function choose(id: string) {
    const next = options.find((font) => font.id === id);
    if (!next) return;
    loadFont(next);
    setToken(fontToken, next.stack);
    const fitted = nearestWeight(next.weights, weight);
    if (fitted !== weight) setToken(weightToken, String(fitted));
  }

  const name = current?.label ?? primaryFamily(stack);
  return (
    <fieldset className="grid gap-1 border-t border-line pt-2">
      <legend className="sr-only">{ROLE_LABEL[role]}</legend>
      <ControlRow label={ROLE_LABEL[role]} value={name}>
        <select
          aria-label={ROLE_LABEL[role]}
          value={current?.id ?? CUSTOM}
          onChange={(event) => choose(event.target.value)}
          className="min-h-11 rounded-xl border border-line bg-surface px-3"
        >
          {!current && (
            <option value={CUSTOM}>{primaryFamily(stack) || "Custom"} (imported)</option>
          )}
          {options.map((font) => (
            <option key={font.id} value={font.id}>
              {font.label}
            </option>
          ))}
        </select>
      </ControlRow>
      <p
        data-testid={`specimen-${role}`}
        className="rounded-xl border border-line bg-surface px-3 py-2 text-ink"
        style={{
          fontFamily: stack,
          fontWeight: weight,
          fontSize: role === "display" ? "1.5rem" : "1rem",
          lineHeight: 1.3,
        }}
      >
        {SAMPLE[role]}
      </p>
      {!usable && (
        <p role="status" className="text-xs text-muted">
          This font could not load here (offline or blocked), so a fallback is showing. It will load
          on a connection that reaches Google Fonts.
        </p>
      )}
      <SegmentedControl
        label={role === "body" ? "Body weight" : "Display weight"}
        value={String(weights.includes(weight) ? weight : nearestWeight(weights, weight))}
        options={weights.map((w) => ({ value: String(w), label: String(w) }))}
        onChange={(value) => setToken(weightToken, value)}
      />
    </fieldset>
  );
}
