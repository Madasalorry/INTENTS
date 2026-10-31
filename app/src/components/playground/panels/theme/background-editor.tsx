import { useId, useRef, useState } from "react";
import { usePlayground } from "@/lib/playground/store";
import { BACKGROUND_SIZES } from "@/lib/playground/types";
import { BACKGROUND_PRESETS, POSITIONS, samePosition } from "@/lib/playground/theme-logic";
import { ControlRow, SegmentedControl, SliderControl } from "../../controls";
import { canStore, prepareBackgroundImage } from "./image-utils";

const SIZE_LABELS = { cover: "Cover", contain: "Contain", auto: "Original" } as const;

/** Background image: upload, presets, fit, position, strength, remove. */
export function BackgroundEditor() {
  const background = usePlayground((s) => s.theme.background);
  const bgColour = usePlayground((s) => s.theme.tokens["--color-bg"]);
  const setBackground = usePlayground((s) => s.setBackground);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const inputId = useId();

  const apply = (image: string) => {
    if (!canStore(image)) {
      setMessage(
        "This browser has no room left to save that image, so it was not added. Remove the current image or try a smaller one.",
      );
      return;
    }
    setMessage(null);
    setBackground({ image });
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await prepareBackgroundImage(file, bgColour);
      if (result.ok) apply(result.dataUrl);
      else setMessage(result.message);
    } catch {
      setMessage("Something went wrong with that picture. Try another one.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="grid gap-1">
      <ControlRow
        label="Background image"
        hint="Pictures are resized to 1000 px and saved in this browser only."
      >
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={input}
            id={inputId}
            type="file"
            accept="image/*"
            className="sr-only"
            data-testid="background-file"
            aria-label="Upload background image"
            onChange={(event) => void onFile(event.target.files?.[0])}
          />
          <label
            htmlFor={inputId}
            className="inline-flex min-h-11 cursor-pointer items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold focus-within:ring-2 has-[:focus-visible]:ring-2"
          >
            {busy ? "Resizing…" : "Upload image"}
          </label>
          <button
            type="button"
            disabled={!background.image}
            onClick={() => {
              setMessage(null);
              setBackground({ image: null });
            }}
            className="min-h-11 rounded-full border border-line px-4 text-sm disabled:opacity-40"
          >
            Remove image
          </button>
        </div>
        <p role="status" className={`text-xs ${message ? "text-red-800" : "sr-only"}`}>
          {message ?? ""}
        </p>
      </ControlRow>

      <ControlRow label="Built-in backgrounds">
        <div className="grid grid-cols-4 gap-2">
          {BACKGROUND_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              aria-label={`Use ${preset.label} background`}
              aria-pressed={background.image === preset.image}
              onClick={() => {
                setMessage(null);
                setBackground({ image: preset.image, size: "cover", position: "center" });
              }}
              className="grid min-h-11 gap-1 rounded-xl border border-line p-1 text-center text-xs aria-pressed:ring-2 aria-pressed:ring-ink"
            >
              <span
                aria-hidden
                className="h-14 rounded-lg border border-line bg-bg"
                style={{
                  backgroundImage: `url("${preset.image}")`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              />
              <span>{preset.label}</span>
            </button>
          ))}
        </div>
      </ControlRow>

      <SegmentedControl
        label="Fit"
        value={background.size}
        options={BACKGROUND_SIZES.map((size) => ({ value: size, label: SIZE_LABELS[size] }))}
        onChange={(size) => setBackground({ size })}
      />

      <ControlRow label="Position" value={background.position}>
        <div
          role="radiogroup"
          aria-label="Background position"
          className="grid w-fit grid-cols-3 gap-1"
        >
          {POSITIONS.map((position) => {
            const selected = samePosition(background.position, position.value);
            return (
              <button
                key={position.value}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={`Position ${position.label}`}
                onClick={() => setBackground({ position: position.value })}
                className={`grid h-11 w-11 place-items-center rounded-lg border border-line ${selected ? "bg-ink text-bg" : "bg-surface"}`}
              >
                <span
                  aria-hidden
                  className={`h-2.5 w-2.5 rounded-full ${selected ? "bg-bg" : "bg-muted"}`}
                />
              </button>
            );
          })}
        </div>
      </ControlRow>

      <SliderControl
        label="Image opacity"
        value={Math.round(background.opacity * 100)}
        min={0}
        max={100}
        unit="%"
        onChange={(value) => setBackground({ opacity: value / 100 })}
        onReset={() => setBackground({ opacity: 1 })}
      />
    </div>
  );
}
