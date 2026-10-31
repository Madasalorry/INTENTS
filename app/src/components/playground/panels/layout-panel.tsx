import { ChevronDown, ChevronUp, GripVertical } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  DEFAULT_MODULES,
  MODULE_LABEL,
  type ModuleConfig,
  type ModuleId,
} from "@/components/screens";
import {
  gapToIndex,
  isComplete,
  isOverlay,
  normalise,
  orderNotes,
} from "@/lib/playground/layout-logic";
import { usePlayground } from "@/lib/playground/store";
import { ModuleOptions } from "./module-options";

/** A drag in progress (mouse or touch): which module, and the gap it would drop into. */
type Drag = { id: ModuleId; gap: number; y: number };
/** A keyboard pick-up: the list as it was, so Escape can put everything back. */
type Grab = { id: ModuleId; original: ModuleConfig[] };
type FocusTarget = { id: ModuleId; part: "handle" | "up" | "down" };

const HELP_ID = "layout-help";
const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/**
 * The Modules panel: a sortable list. Drag the handle (mouse, touch), or use the keyboard
 * (Space to pick up, arrows to move, Space or Enter to drop, Escape to cancel), or the up and
 * down buttons. Every move goes straight to the store, so the preview follows. Nothing is blocked.
 */
export function LayoutPanel() {
  const modules = usePlayground((s) => s.layout.modules);
  const moveModule = usePlayground((s) => s.moveModule);
  const updateModule = usePlayground((s) => s.updateModule);
  const setModules = usePlayground((s) => s.setModules);
  const resetModules = usePlayground((s) => s.resetModules);

  const [drag, setDrag] = useState<Drag | null>(null);
  const [grab, setGrab] = useState<Grab | null>(null);
  const [open, setOpen] = useState<ModuleId | null>(null);
  const [message, setMessage] = useState("");
  // Native drag and drop is for the mouse. Touch and pen use pointer events (see below).
  const [nativeDrag, setNativeDrag] = useState(true);

  const listRef = useRef<HTMLOListElement>(null);
  const rowRefs = useRef(new Map<ModuleId, HTMLLIElement>());
  const buttonRefs = useRef(new Map<string, HTMLButtonElement>());
  const grabRef = useRef<Grab | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const focusAfter = useRef<FocusTarget | null>(null);

  grabRef.current = grab;
  dragRef.current = drag;

  // Moving a row can drop focus; put it back on the control the person was using.
  useEffect(() => {
    const target = focusAfter.current;
    if (!target) return;
    focusAfter.current = null;
    buttonRefs.current.get(`${target.id}:${target.part}`)?.focus();
  }, [modules]);

  const photoVisible = modules.some((m) => m.id === "photo" && m.visible);
  const allVisible = modules.every((m) => m.visible);
  const complete = isComplete(modules);
  const notes = orderNotes(modules);
  const total = modules.length;

  const current = () => usePlayground.getState().layout.modules;
  const indexOf = (id: ModuleId) => current().findIndex((m) => m.id === id);
  const place = (id: ModuleId) => `position ${indexOf(id) + 1} of ${current().length}`;

  function move(id: ModuleId, toIndex: number, part?: FocusTarget["part"]): boolean {
    const from = indexOf(id);
    const to = Math.max(0, Math.min(current().length - 1, toIndex));
    if (from < 0 || to === from) return false;
    if (part) focusAfter.current = { id, part };
    moveModule(id, to);
    return true;
  }

  function step(id: ModuleId, delta: number, part: FocusTarget["part"]) {
    if (move(id, indexOf(id) + delta, part)) {
      setMessage(`Moved ${MODULE_LABEL[id]} to ${place(id)}.`);
    } else {
      setMessage(`${MODULE_LABEL[id]} is already ${delta < 0 ? "first" : "last"}.`);
    }
  }

  // Where would a drop at this height land? Counts the rows whose middle is above the pointer.
  function gapAt(clientY: number): { gap: number; y: number } {
    const list = listRef.current;
    const rows = current().map((m) => rowRefs.current.get(m.id));
    if (!list || rows.some((row) => !row)) return { gap: 0, y: 0 };
    const top = list.getBoundingClientRect().top;
    const rects = rows.map((row) => row!.getBoundingClientRect());
    let gap = 0;
    for (const rect of rects) if (clientY > rect.top + rect.height / 2) gap += 1;
    const y =
      gap < rects.length ? rects[gap].top - top - 2 : rects[rects.length - 1].bottom - top + 2;
    return { gap, y };
  }

  function track(id: ModuleId, clientY: number) {
    const next = gapAt(clientY);
    const prev = dragRef.current;
    if (!prev || prev.id !== id || prev.gap !== next.gap || prev.y !== next.y) {
      setDrag({ id, ...next });
    }
  }

  function drop(target: Drag | null) {
    setDrag(null);
    if (!target) return;
    const from = indexOf(target.id);
    const to = gapToIndex(from, target.gap);
    if (move(target.id, to)) {
      setMessage(`Dropped ${MODULE_LABEL[target.id]} at ${place(target.id)}.`);
    } else {
      setMessage(`${MODULE_LABEL[target.id]} stays at ${place(target.id)}.`);
    }
  }

  // Mouse: native HTML5 drag and drop, started from the handle.
  function onDragStart(event: DragEvent<HTMLButtonElement>, id: ModuleId) {
    const row = rowRefs.current.get(id);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", id);
    if (row) event.dataTransfer.setDragImage(row, 24, 24);
    setDrag({ id, ...gapAt(event.clientY) });
    setMessage(`Dragging ${MODULE_LABEL[id]}.`);
  }
  function onListDragOver(event: DragEvent<HTMLOListElement>) {
    const active = dragRef.current;
    if (!active) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    track(active.id, event.clientY);
  }
  function onListDrop(event: DragEvent<HTMLOListElement>) {
    const active = dragRef.current;
    if (!active) return;
    event.preventDefault();
    drop({ id: active.id, ...gapAt(event.clientY) });
  }

  // Touch and pen: pointer events on the handle, with the pointer captured until release.
  function onPointerDown(event: PointerEvent<HTMLButtonElement>, id: ModuleId) {
    if (event.pointerType === "mouse") {
      setNativeDrag(true);
      return;
    }
    setNativeDrag(false);
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ id, ...gapAt(event.clientY) });
    setMessage(`Dragging ${MODULE_LABEL[id]}.`);
  }
  function onPointerMove(event: PointerEvent<HTMLButtonElement>, id: ModuleId) {
    if (event.pointerType === "mouse" || dragRef.current?.id !== id) return;
    track(id, event.clientY);
  }
  function onPointerUp(event: PointerEvent<HTMLButtonElement>, id: ModuleId) {
    if (event.pointerType === "mouse" || dragRef.current?.id !== id) return;
    drop({ id, ...gapAt(event.clientY) });
  }

  // Keyboard: Space or Enter picks up, arrows move, Space or Enter drops, Escape cancels.
  function endGrab(message: string) {
    setGrab(null);
    setMessage(message);
  }
  function onHandleKeyDown(event: KeyboardEvent<HTMLButtonElement>, id: ModuleId) {
    const active = grabRef.current;
    const label = MODULE_LABEL[id];
    if (!active || active.id !== id) {
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        setGrab({ id, original: current() });
        setMessage(
          `Picked up ${label}, ${place(id)}. Use the arrow keys to move it, Space or Enter to drop, Escape to cancel.`,
        );
      }
      return;
    }
    const at = indexOf(id);
    switch (event.key) {
      case "ArrowUp":
      case "ArrowLeft":
        event.preventDefault();
        if (move(id, at - 1, "handle")) setMessage(`${label}, ${place(id)}.`);
        else setMessage(`${label} is first.`);
        break;
      case "ArrowDown":
      case "ArrowRight":
        event.preventDefault();
        if (move(id, at + 1, "handle")) setMessage(`${label}, ${place(id)}.`);
        else setMessage(`${label} is last.`);
        break;
      case "Home":
        event.preventDefault();
        if (move(id, 0, "handle")) setMessage(`${label}, ${place(id)}.`);
        break;
      case "End":
        event.preventDefault();
        if (move(id, current().length - 1, "handle")) setMessage(`${label}, ${place(id)}.`);
        break;
      case " ":
      case "Enter":
        event.preventDefault();
        endGrab(`Dropped ${label} at ${place(id)}.`);
        break;
      case "Escape":
        event.preventDefault();
        setModules(active.original);
        focusAfter.current = { id, part: "handle" };
        endGrab(
          `Cancelled. ${label} is back at position ${active.original.findIndex((m) => m.id === id) + 1} of ${active.original.length}.`,
        );
        break;
    }
  }
  function onHandleBlur(id: ModuleId) {
    // Leaving the handle drops the module where it is. Wait a tick: a move can blur and refocus.
    window.setTimeout(() => {
      const active = grabRef.current;
      if (!active || active.id !== id) return;
      if (document.activeElement === buttonRefs.current.get(`${id}:handle`)) return;
      endGrab(`Dropped ${MODULE_LABEL[id]} at ${place(id)}.`);
    }, 0);
  }

  function showAll() {
    setModules(current().map((m) => (m.visible ? m : { ...m, visible: true })));
    setMessage("All modules are shown.");
  }
  function reset() {
    resetModules();
    setGrab(null);
    setMessage("Layout reset to the default order.");
  }

  return (
    <div>
      <p id={HELP_ID} className="mb-2 text-xs text-muted">
        Drag a handle to reorder, or focus it and press Space, then the arrow keys, then Space to
        drop (Escape cancels). The arrow buttons work too.
      </p>
      <ol
        ref={listRef}
        aria-label="Profile modules, in order"
        data-layout-list
        className="relative grid gap-1"
        onDragOver={onListDragOver}
        onDrop={onListDrop}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setDrag((prev) => (prev ? { ...prev, y: -100 } : prev));
          }
        }}
      >
        {modules.map((config, index) => {
          const id = config.id;
          const label = MODULE_LABEL[id];
          const grabbed = grab?.id === id;
          const dragging = drag?.id === id;
          const expanded = open === id;
          const onPhoto = isOverlay(config, photoVisible) && config.visible;
          const registerButton =
            (part: FocusTarget["part"]) => (node: HTMLButtonElement | null) => {
              if (node) buttonRefs.current.set(`${id}:${part}`, node);
              else buttonRefs.current.delete(`${id}:${part}`);
            };
          return (
            <li
              key={id}
              ref={(node) => {
                if (node) rowRefs.current.set(id, node);
                else rowRefs.current.delete(id);
              }}
              data-layout-row={id}
              className={`rounded-xl border bg-surface ${
                grabbed ? "border-accent ring-2 ring-accent" : "border-line"
              } ${dragging ? "opacity-50" : ""}`}
            >
              <div className="flex items-center">
                <button
                  type="button"
                  ref={registerButton("handle")}
                  draggable={nativeDrag}
                  data-drag-handle={id}
                  aria-label={`Reorder ${label}, ${index + 1} of ${total}`}
                  aria-describedby={HELP_ID}
                  aria-pressed={grabbed}
                  onDragStart={(event) => onDragStart(event, id)}
                  onDragEnd={() => setDrag(null)}
                  onPointerDown={(event) => onPointerDown(event, id)}
                  onPointerMove={(event) => onPointerMove(event, id)}
                  onPointerUp={(event) => onPointerUp(event, id)}
                  onPointerCancel={(event) => {
                    // A mouse drag ends with pointercancel when the browser takes over; keep it.
                    if (event.pointerType !== "mouse") setDrag(null);
                  }}
                  onKeyDown={(event) => onHandleKeyDown(event, id)}
                  onBlur={() => onHandleBlur(id)}
                  style={{ touchAction: "none" }}
                  className={`flex min-h-11 min-w-11 cursor-grab items-center justify-center rounded-xl text-muted active:cursor-grabbing ${FOCUS_RING} ${
                    grabbed ? "bg-bg text-ink" : ""
                  }`}
                >
                  <GripVertical aria-hidden className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  aria-expanded={expanded}
                  aria-controls={`module-options-${id}`}
                  onClick={() => setOpen(expanded ? null : id)}
                  className={`flex min-h-11 min-w-0 flex-1 items-center gap-1 rounded-xl px-1 text-left ${FOCUS_RING}`}
                >
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block text-sm font-semibold ${config.visible ? "" : "text-muted line-through"}`}
                    >
                      {label}
                    </span>
                    {(onPhoto || id === "interestBadge" || !config.visible) && (
                      <span className="flex flex-wrap gap-1 pb-1">
                        {!config.visible && <Tag>Hidden</Tag>}
                        {onPhoto && <Tag>On the photo</Tag>}
                        {id === "interestBadge" && <Tag>Inbox profile only</Tag>}
                      </span>
                    )}
                  </span>
                  <ChevronDown
                    aria-hidden
                    className={`h-4 w-4 shrink-0 text-muted transition-transform ${expanded ? "rotate-180" : ""}`}
                  />
                  <span className="sr-only">{expanded ? "Hide options" : "Show options"}</span>
                </button>
                <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={config.visible}
                    aria-label={`Show ${label}`}
                    onChange={(event) => {
                      updateModule(id, { visible: event.target.checked });
                      setMessage(`${label} is ${event.target.checked ? "shown" : "hidden"}.`);
                    }}
                    className="h-6 w-11 cursor-pointer accent-accent"
                  />
                </label>
                <button
                  type="button"
                  ref={registerButton("up")}
                  aria-label={`Move ${label} up`}
                  disabled={index === 0}
                  onClick={() => step(id, -1, "up")}
                  className={`flex min-h-11 min-w-11 items-center justify-center rounded-xl disabled:opacity-30 ${FOCUS_RING}`}
                >
                  <ChevronUp aria-hidden className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  ref={registerButton("down")}
                  aria-label={`Move ${label} down`}
                  disabled={index === total - 1}
                  onClick={() => step(id, 1, "down")}
                  className={`flex min-h-11 min-w-11 items-center justify-center rounded-xl disabled:opacity-30 ${FOCUS_RING}`}
                >
                  <ChevronDown aria-hidden className="h-5 w-5" />
                </button>
              </div>
              {expanded && (
                <div id={`module-options-${id}`} className="border-t border-line px-3 py-2">
                  <ModuleOptions config={config} />
                </div>
              )}
            </li>
          );
        })}
        {drag && drag.y >= 0 && (
          <li
            aria-hidden
            data-drop-indicator
            className="pointer-events-none absolute inset-x-0 h-1 rounded-full bg-accent"
            style={{ top: drag.y }}
          />
        )}
      </ol>

      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={showAll}
          disabled={allVisible}
          className={`min-h-11 rounded-full border border-line px-4 text-sm font-semibold disabled:opacity-40 ${FOCUS_RING}`}
        >
          Show all
        </button>
        <button
          type="button"
          onClick={reset}
          className={`min-h-11 rounded-full border border-line px-4 text-sm font-semibold ${FOCUS_RING}`}
        >
          Reset layout
        </button>
      </div>

      {(notes.length > 0 || !complete) && (
        <ul aria-label="Layout hints" className="mt-3 grid gap-1 text-xs text-muted">
          {!complete && (
            <li className="flex flex-wrap items-center gap-2">
              Some modules are missing from this layout.
              <button
                type="button"
                onClick={() => setModules(normalise(modules, DEFAULT_MODULES))}
                className={`min-h-11 rounded-full border border-line px-3 font-semibold text-ink ${FOCUS_RING}`}
              >
                Add them back
              </button>
            </li>
          )}
          {notes.map((note) => (
            <li key={note.id} data-layout-note={note.id}>
              {note.text}
            </li>
          ))}
        </ul>
      )}

      <p role="status" aria-live="polite" className="sr-only">
        {message}
      </p>
    </div>
  );
}

function Tag({ children }: { children: string }) {
  return (
    <span className="rounded-full border border-line px-2 text-[11px] leading-5 text-muted">
      {children}
    </span>
  );
}
