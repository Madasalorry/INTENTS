import {
  DEFAULT_MODULES,
  MODULE_LABEL,
  type ModuleAlign,
  type ModuleConfig,
  type ModuleLook,
  type ModulePlacement,
} from "@/components/screens";
import { usePlayground } from "@/lib/playground/store";
import {
  ControlButton,
  ScaleControl,
  SegmentedControl,
  SliderControl,
  ToggleControl,
} from "../controls";

const LOOKS: { value: ModuleLook; label: string }[] = [
  { value: "text", label: "Text" },
  { value: "pill", label: "Pill" },
  { value: "outline", label: "Outline" },
];
const PLACEMENTS: { value: ModulePlacement; label: string }[] = [
  { value: "overlay", label: "On the photo" },
  { value: "flow", label: "Below the photo" },
];
const ALIGNS: { value: ModuleAlign; label: string }[] = [
  { value: "start", label: "Start" },
  { value: "center", label: "Centre" },
  { value: "end", label: "End" },
];
const SCALES = [0.5, 0.75, 1, 1.25, 1.5, 2].map((value) => ({ value, label: `${value}×` }));

const HAS_LOOK = new Set(["intent", "interestBadge", "interests"]);
const HAS_PLACEMENT = new Set(["nameAge", "location"]);

/** Spacing used when the user turns "Auto" off: close to the card's own module gap. */
const FIRST_MANUAL_SPACE = 0.75;

/**
 * The options one module supports, written through updateModule so the preview changes on
 * every input. The photo only takes extra space above it; the rest also take align and scale.
 */
export function ModuleOptions({ config }: { config: ModuleConfig }) {
  const updateModule = usePlayground((s) => s.updateModule);
  const { id } = config;
  const base = DEFAULT_MODULES.find((m) => m.id === id);
  const isPhoto = id === "photo";
  const auto = config.spaceBefore == null;

  const resetOptions = () =>
    updateModule(id, {
      look: base?.look,
      placement: base?.placement,
      align: base?.align,
      spaceBefore: base?.spaceBefore,
      scale: base?.scale,
    });

  return (
    <div
      role="group"
      aria-label={`Options for ${MODULE_LABEL[id]}`}
      className="grid gap-0.5 border-t border-line pb-2 pt-1"
    >
      {HAS_LOOK.has(id) && (
        <SegmentedControl
          label="Look"
          value={config.look ?? base?.look ?? "text"}
          options={LOOKS}
          onChange={(look) => updateModule(id, { look })}
        />
      )}
      {HAS_PLACEMENT.has(id) && (
        <SegmentedControl
          label="Placement"
          value={config.placement ?? "overlay"}
          options={PLACEMENTS}
          onChange={(placement) => updateModule(id, { placement })}
        />
      )}
      {!isPhoto && (
        <SegmentedControl
          label="Align"
          value={config.align ?? "start"}
          options={ALIGNS}
          onChange={(align) => updateModule(id, { align })}
        />
      )}
      <ToggleControl
        label="Automatic space above"
        checked={auto}
        onChange={(on) => updateModule(id, { spaceBefore: on ? undefined : FIRST_MANUAL_SPACE })}
        hint={auto ? "Uses the gap between modules." : undefined}
      />
      {!auto && (
        <SliderControl
          label="Space above"
          value={config.spaceBefore ?? FIRST_MANUAL_SPACE}
          min={0}
          max={6}
          step={0.25}
          unit="rem"
          defaultValue={FIRST_MANUAL_SPACE}
          onChange={(spaceBefore) => updateModule(id, { spaceBefore })}
          onReset={() => updateModule(id, { spaceBefore: undefined })}
        />
      )}
      {!isPhoto && (
        <ScaleControl
          label="Text size"
          value={config.scale ?? 1}
          options={SCALES}
          onChange={(scale) => updateModule(id, { scale })}
          onReset={() => updateModule(id, { scale: undefined })}
        />
      )}
      <div>
        <ControlButton onClick={resetOptions}>Reset {MODULE_LABEL[id]} options</ControlButton>
      </div>
    </div>
  );
}
