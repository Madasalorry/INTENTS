/**
 * Design Playground only. One draggable module: motion Reorder item with a drag handle (pointer) and
 * arrow keys (keyboard). `onDragEnd` fires when a drag is released, so the screen can save and announce.
 */
import { GripVertical } from "lucide-react";
import { Reorder, useDragControls } from "motion/react";
import { useId, type KeyboardEvent, type ReactNode } from "react";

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

export function DraggableModule({
  id,
  label,
  index,
  total,
  onMove,
  onDragEnd,
  children,
}: {
  id: string;
  label: string;
  index: number;
  total: number;
  onMove: (delta: -1 | 1) => void;
  onDragEnd?: () => void;
  children: ReactNode;
}) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      as="div"
      value={id}
      onDragEnd={onDragEnd}
      dragListener={false}
      dragControls={controls}
      className="relative rounded-2xl outline-dashed outline-1 outline-offset-2 outline-accent/50"
    >
      <Handle label={label} index={index} total={total} onMove={onMove} controls={controls} />
      {children}
    </Reorder.Item>
  );
}
