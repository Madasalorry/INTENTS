/**
 * Design Playground only — draggable sections for the redesign screens.
 *
 * Each redesign screen builds a list of sections (a ring, a card, a control, a chart...). With
 * design mode off, `SectionStack` renders them exactly as before, in their saved order (the default
 * order when nothing is saved), with layout-neutral wrappers only (`display: contents`). With design mode on, every section gets a
 * drag handle: drag it up or down, or focus it and press the arrow keys. The order is saved per
 * screen and variation in the playground state, so it survives a reload and goes into the JSON export
 * and Save to GitHub. Navigation chrome (the top bar and the tab bar) is not a section and stays put.
 *
 * Radix Switch for the mode, `motion` Reorder for the drag; reduced motion is honoured.
 */
import { GripVertical } from "lucide-react";
import { Reorder, useDragControls, useReducedMotion } from "motion/react";
import { Switch } from "radix-ui";
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { moveId, resolveOrder } from "@/lib/playground/section-order";
import { usePlayground } from "@/lib/playground/store";
import { spring } from "./ring-geometry";

export type Section = { id: string; label: string; node: ReactNode };

function Handle({
  label,
  index,
  total,
  onMove,
  controls,
}: {
  label: string;
  index: number;
  total: number;
  onMove: (delta: -1 | 1) => void;
  controls: ReturnType<typeof useDragControls>;
}) {
  const hint = useId();
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      event.preventDefault();
      onMove(-1);
    } else if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      event.preventDefault();
      onMove(1);
    }
  };
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label={`Move ${label}, ${index + 1} of ${total}`}
        aria-describedby={hint}
        onPointerDown={(event) => controls.start(event)}
        onKeyDown={onKey}
        className="grid min-h-11 min-w-11 cursor-grab touch-none place-items-center rounded-xl text-muted active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <GripVertical aria-hidden className="size-5" />
      </button>
      <span className="type-xs text-muted">{label}</span>
      <span id={hint} className="sr-only">
        Drag to move, or press the up and down arrow keys.
      </span>
    </div>
  );
}

function DesignItem({
  section,
  index,
  total,
  onMove,
}: {
  section: Section;
  index: number;
  total: number;
  onMove: (delta: -1 | 1) => void;
}) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      as="div"
      value={section.id}
      dragListener={false}
      dragControls={controls}
      className="relative rounded-2xl outline-dashed outline-1 outline-offset-2 outline-accent/50"
    >
      <Handle
        label={section.label}
        index={index}
        total={total}
        onMove={onMove}
        controls={controls}
      />
      {section.node}
    </Reorder.Item>
  );
}

/** The sections of one screen and variation, in their saved order. */
export function SectionStack({
  layoutKey,
  sections,
  design,
  className,
}: {
  layoutKey: string;
  sections: Section[];
  design: boolean;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const saved = usePlayground((s) => s.layout.screens[layoutKey]);
  const setOrder = usePlayground((s) => s.setSectionOrder);
  const [announce, setAnnounce] = useState("");
  const order = resolveOrder(
    sections.map((s) => s.id),
    saved,
  );
  const byId = new Map(sections.map((s) => [s.id, s]));
  const ordered = order.map((id) => byId.get(id)).filter((s): s is Section => Boolean(s));
  if (!design) {
    return (
      <div className={className}>
        {ordered.map((s) => (
          <div key={s.id} className="contents">
            {s.node}
          </div>
        ))}
      </div>
    );
  }
  const move = (id: string, delta: -1 | 1) => {
    const next = moveId(order, id, delta);
    setOrder(layoutKey, next);
    const label = byId.get(id)?.label ?? id;
    setAnnounce(`${label} moved to position ${next.indexOf(id) + 1} of ${next.length}`);
  };
  return (
    <>
      <Reorder.Group
        as="div"
        axis="y"
        values={order}
        onReorder={(ids: string[]) => setOrder(layoutKey, ids)}
        transition={reduce ? { duration: 0 } : spring}
        className={className}
      >
        {ordered.map((s, i) => (
          <DesignItem
            key={s.id}
            section={s}
            index={i}
            total={ordered.length}
            onMove={(d) => move(s.id, d)}
          />
        ))}
      </Reorder.Group>
      <p role="status" aria-live="polite" className="sr-only">
        {announce}
      </p>
    </>
  );
}

/** The design-mode switch and the reset button, for a screen's settings popover. */
export function DesignControls({
  layoutKey,
  design,
  onDesign,
}: {
  layoutKey: string;
  design: boolean;
  onDesign: (on: boolean) => void;
}) {
  const id = useId();
  const reset = usePlayground((s) => s.resetSectionOrder);
  return (
    <div className="grid gap-2 border-t border-line pt-2">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="type-sm">
          Drag sections to reorder
        </label>
        <Switch.Root
          id={id}
          checked={design}
          onCheckedChange={onDesign}
          className="relative h-8 w-[3.25rem] shrink-0 rounded-full border border-line bg-bg data-[state=checked]:border-accent data-[state=checked]:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Switch.Thumb className="block size-6 translate-x-[3px] rounded-full bg-muted transition-transform data-[state=checked]:translate-x-[23px] data-[state=checked]:bg-accent-ink motion-reduce:transition-none" />
        </Switch.Root>
      </div>
      <button
        type="button"
        onClick={() => reset(layoutKey)}
        className="min-h-11 rounded-full border border-line px-4 type-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Reset section order
      </button>
    </div>
  );
}
