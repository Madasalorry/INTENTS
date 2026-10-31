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

/** Today's live layout. Name, age and location sit on the photo; the badge is hidden unless given. */
export const DEFAULT_MODULES: ModuleConfig[] = [
  { id: "photo", visible: true },
  { id: "nameAge", visible: true, placement: "overlay" },
  { id: "location", visible: true, placement: "overlay" },
  { id: "bio", visible: true },
  { id: "intent", visible: true, look: "text" },
  { id: "interests", visible: true, look: "text" },
  { id: "details", visible: true },
  { id: "prompts", visible: true },
  { id: "interestBadge", visible: true, look: "pill" },
];
