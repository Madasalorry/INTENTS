/**
 * The parts of a profile card, in display order. The live app uses DEFAULT_MODULES, which
 * reproduces today's layout. The playground passes its own list.
 */
export const MODULE_IDS = [
  "photo",
  "nameAge",
  "location",
  "intent",
  "bio",
  "interestBadge",
  "interests",
  "details",
  "prompts",
] as const;

export type ModuleId = (typeof MODULE_IDS)[number];
export type ModuleLook = "text" | "pill" | "outline";
export type ModuleAlign = "start" | "center" | "end";
export type ModulePlacement = "overlay" | "flow";

export type ModuleConfig = {
  id: ModuleId;
  visible: boolean;
  /** nameAge and location only: sit on the photo, or flow below it in order. */
  placement?: ModulePlacement;
  /** intent, interestBadge and interests only. */
  look?: ModuleLook;
  align?: ModuleAlign;
  /** Extra space above this module, in rem. Omit to use the card's module gap. */
  spaceBefore?: number;
  /** Size multiplier for the module's text. 1 is normal. */
  scale?: number;
};

export const MODULE_LABEL: Record<ModuleId, string> = {
  photo: "Photo",
  nameAge: "Name and age",
  location: "Location",
  intent: "INTENT badge (Looking for)",
  bio: "Bio",
  interestBadge: "Interest badge (level)",
  interests: "Interest tags",
  details: "Details",
  prompts: "Prompts",
};

/**
 * The live layout (the owner's design of 2026-10-31): name and age above the photo, location
 * below it, the interest badge after the bio. The badge shows only where an interest exists.
 */
export const DEFAULT_MODULES: ModuleConfig[] = [
  { id: "intent", visible: true, look: "text" },
  { id: "nameAge", visible: true, placement: "flow" },
  { id: "photo", visible: true },
  { id: "bio", visible: true, scale: 1 },
  { id: "location", visible: true, placement: "flow", align: "center", scale: 1.25 },
  { id: "interestBadge", visible: true, look: "pill", scale: 1, align: "start" },
  { id: "details", visible: true },
  { id: "interests", visible: true, look: "text" },
  { id: "prompts", visible: true },
];
