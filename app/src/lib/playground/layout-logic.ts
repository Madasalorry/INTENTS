import type { ModuleConfig, ModuleId } from "@/components/screens";

/**
 * Pure helpers for the Modules panel: reorder, move, normalise and explain the module list.
 * No React and no runtime imports, so node can load this file for its tests.
 */

/** Short names used inside sentences. The key order is the default module order. */
const SHORT_NAME: Record<ModuleId, string> = {
  photo: "photo",
  nameAge: "name and age",
  location: "location",
  intent: "INTENT badge",
  bio: "bio",
  interestBadge: "interest badge",
  interests: "interest tags",
  details: "details",
  prompts: "prompts",
};

/** Every module id once, in the stable fallback order. */
export const LAYOUT_IDS = Object.keys(SHORT_NAME) as ModuleId[];

export type OrderNote = { id: string; text: string };

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Moves one module so it ends at `toIndex` (its index in the new list). The index is clamped,
 * never refused. Returns the same array when nothing changes.
 */
export function reorder(modules: ModuleConfig[], id: ModuleId, toIndex: number): ModuleConfig[] {
  const from = modules.findIndex((m) => m.id === id);
  if (from < 0 || !Number.isFinite(toIndex)) return modules;
  const to = clamp(Math.trunc(toIndex), 0, modules.length - 1);
  if (to === from) return modules;
  const list = [...modules];
  const [item] = list.splice(from, 1);
  list.splice(to, 0, item);
  return list;
}

/** Moves a module up (negative) or down (positive) by `delta` places. */
export function moveBy(modules: ModuleConfig[], id: ModuleId, delta: number): ModuleConfig[] {
  const from = modules.findIndex((m) => m.id === id);
  if (from < 0) return modules;
  return reorder(modules, id, from + delta);
}

/**
 * Turns a drop position into a final index. `gap` counts the slots between rows: 0 is above the
 * first row, `length` is below the last. Dropping into the gap just above or below the row itself
 * leaves it where it is.
 */
export function gapToIndex(from: number, gap: number): number {
  return gap > from ? gap - 1 : gap;
}

/** The ids of the visible modules, in list order. */
export function visibleOrder(modules: ModuleConfig[]): ModuleId[] {
  return modules.filter((m) => m.visible).map((m) => m.id);
}

/**
 * True when the module is drawn on top of the photo. Only name and age and location can be,
 * when their placement is "overlay" (the default) and the photo is shown. An overlay module is
 * drawn inside the photo, so its place in the list does not change where it appears.
 */
export function isOverlay(config: ModuleConfig, photoVisible = true): boolean {
  return (
    photoVisible &&
    (config.id === "nameAge" || config.id === "location") &&
    (config.placement ?? "overlay") === "overlay"
  );
}

/**
 * The visible modules in the order they appear in the preview (the order of `[data-module]`
 * in the DOM): the photo, then the modules on top of it, with the rest in list order.
 */
export function renderedOrder(modules: ModuleConfig[]): ModuleId[] {
  const visible = modules.filter((m) => m.visible);
  const photoVisible = visible.some((m) => m.id === "photo");
  const out: ModuleId[] = [];
  for (const config of visible) {
    if (config.id === "photo") {
      out.push("photo");
      for (const other of visible) if (isOverlay(other, true)) out.push(other.id);
    } else if (!isOverlay(config, photoVisible)) {
      out.push(config.id);
    }
  }
  return out;
}

/**
 * Makes the list complete and tidy: every module id exactly once. Unknown and repeated entries
 * are dropped (the first one wins), and missing modules are added at the end in the default
 * order, taken from `defaults` when given, else shown with no options.
 */
export function normalise(modules: ModuleConfig[], defaults: ModuleConfig[] = []): ModuleConfig[] {
  const known = new Set<string>(LAYOUT_IDS);
  const seen = new Set<ModuleId>();
  const out: ModuleConfig[] = [];
  for (const config of modules) {
    if (!known.has(config.id) || seen.has(config.id)) continue;
    seen.add(config.id);
    out.push(config);
  }
  for (const id of LAYOUT_IDS) {
    if (seen.has(id)) continue;
    out.push({ ...(defaults.find((m) => m.id === id) ?? { id, visible: true }) });
  }
  return out;
}

/** True when the list has every module exactly once. */
export function isComplete(modules: ModuleConfig[]): boolean {
  return (
    modules.length === LAYOUT_IDS.length &&
    new Set(modules.map((m) => m.id)).size === LAYOUT_IDS.length
  );
}

function join(words: string[]): string {
  if (words.length <= 1) return words.join("");
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

function capital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Calm, informational hints about the current order. They never block a move.
 * Each has a stable id so the panel can key them.
 */
export function orderNotes(modules: ModuleConfig[]): OrderNote[] {
  const notes: OrderNote[] = [];
  const visible = modules.filter((m) => m.visible);
  if (!visible.length) {
    return [
      {
        id: "empty",
        text: "Every module is hidden, so the card is empty. Turn some back on to see them.",
      },
    ];
  }
  const photoVisible = visible.some((m) => m.id === "photo");
  const shown = renderedOrder(modules);

  const onPhoto = visible
    .filter((m) => isOverlay(m, true) && photoVisible)
    .map((m) => SHORT_NAME[m.id]);
  if (onPhoto.length) {
    notes.push({
      id: "overlay",
      text: `${capital(join(onPhoto))} ${onPhoto.length > 1 ? "sit" : "sits"} on the photo, so ${
        onPhoto.length > 1 ? "their rows do not" : "its row does not"
      } change where ${onPhoto.length > 1 ? "they appear" : "it appears"}. Their order among themselves still counts. Set the placement to flow in the options to place ${
        onPhoto.length > 1 ? "them" : "it"
      } in the list.`,
    });
  }
  const flowing = visible
    .filter(
      (m) =>
        (m.id === "nameAge" || m.id === "location") && (m.placement ?? "overlay") === "overlay",
    )
    .filter(() => !photoVisible)
    .map((m) => SHORT_NAME[m.id]);
  if (flowing.length) {
    notes.push({
      id: "overlay-no-photo",
      text: `The photo is hidden, so ${join(flowing)} ${flowing.length > 1 ? "follow" : "follows"} the list order.`,
    });
  }

  if (photoVisible && shown[0] !== "photo") {
    const above = shown.slice(0, shown.indexOf("photo")).map((id) => SHORT_NAME[id]);
    notes.push({
      id: "photo-not-first",
      text: `The photo is not at the top: ${join(above)} appear${above.length > 1 ? "" : "s"} above it.`,
    });
  }

  const badgeAt = shown.indexOf("interestBadge");
  if (badgeAt >= 0) {
    const person = (["photo", "nameAge", "bio"] as const).filter((id) => {
      const at = shown.indexOf(id);
      return at > badgeAt;
    });
    if (person.length) {
      notes.push({
        id: "badge-first",
        text: `The interest badge is listed above the ${join(person.map((id) => SHORT_NAME[id]))}. The design rules ask for the person to come before the badge.`,
      });
    }
    notes.push({
      id: "badge-inbox",
      text: "The interest badge only shows on the Inbox profile (Open profile).",
    });
  }
  return notes;
}
