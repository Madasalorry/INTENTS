import { useEffect } from "react";
import { ensureFontsLoaded } from "@/lib/playground/fonts";
import { usePlayground } from "@/lib/playground/store";
import { DEFAULT_TOKENS, TOKEN_BY_NAME, formatToken, parseLength } from "@/lib/playground/tokens";
import { SliderControl, ToggleControl } from "../controls";
import { CopyList } from "./type/copy-list";
import { FontPicker } from "./type/font-picker";
import { TypeScale } from "./type/type-scale";
import "./type/font-sync";

function LengthSlider({ name, label }: { name: string; label: string }) {
  const def = TOKEN_BY_NAME[name];
  const raw = usePlayground((s) => s.theme.tokens[name]) ?? def.default;
  const setToken = usePlayground((s) => s.setToken);
  const value = parseLength(raw) ?? parseLength(def.default) ?? 1;
  return (
    <SliderControl
      label={label}
      value={value}
      min={def.min ?? 0.75}
      max={def.max ?? 3.5}
      step={def.step}
      unit={def.unit}
      onChange={(n) => setToken(name, formatToken(def, n))}
      onReset={() => setToken(name, def.default)}
      hint={
        def.unit === "rem"
          ? `${Math.round(value * 16 * 10) / 10}px at the default root size`
          : undefined
      }
    />
  );
}

function LineHeightSlider() {
  const def = TOKEN_BY_NAME["--line-height"];
  const raw = usePlayground((s) => s.theme.tokens["--line-height"]) ?? def.default;
  const setToken = usePlayground((s) => s.setToken);
  const value = Number(raw) || Number(DEFAULT_TOKENS["--line-height"]);
  return (
    <SliderControl
      label="Line height"
      value={value}
      min={def.min ?? 1}
      max={def.max ?? 2}
      step={def.step}
      onChange={(n) => setToken("--line-height", formatToken(def, n))}
      onReset={() => setToken("--line-height", def.default)}
    />
  );
}

/** Fonts, weights, sizes, the live type scale, and every piece of on-screen wording. */
export function TypePanel() {
  const tokens = usePlayground((s) => s.theme.tokens);
  const editing = usePlayground((s) => s.type.editing);
  const setCopyEditing = usePlayground((s) => s.setCopyEditing);

  // Load the fonts a restored design names (also kept in step by ./type/font-sync).
  useEffect(() => {
    ensureFontsLoaded(tokens);
  }, [tokens]);

  return (
    <div className="grid gap-2">
      <FontPicker role="body" />
      <FontPicker role="display" />
      <div className="border-t border-line pt-2">
        <LengthSlider name="--font-size-base" label="Base size" />
        <LengthSlider name="--font-size-display" label="Display size" />
        <LineHeightSlider />
      </div>
      <TypeScale />
      <div className="border-t border-line pt-2">
        <ToggleControl
          label="Click text in the preview to edit"
          checked={editing}
          onChange={setCopyEditing}
          hint="Edits stay in this playground. They do not change the app's wording."
        />
      </div>
      <CopyList />
    </div>
  );
}
