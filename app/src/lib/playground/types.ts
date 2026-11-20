import { z } from "zod";
import { COPY, type CopyKey } from "@/lib/copy";
import { ICON_SLOTS, MODULE_IDS, type IconSlotId, type ModuleConfig } from "@/components/screens";
import { DEFAULT_MODULES } from "@/components/screens";
import { DEFAULT_TOKENS } from "./tokens";
import { LIVE_ICONS, LIVE_PALETTE_ID } from "../live-design";

export const SCREEN_IDS = [
  "landing",
  "onboarding",
  "discover",
  "inbox",
  "chat",
  "you",
  "kit",
  // Redesign row (owner order 2026-11-10): Landing > Onboarding > You > Discover > Inbox > Chat,
  // then the entry screens. Ids are unchanged so saved playground state still loads.
  "landing-redesign",
  "onboarding-redesign",
  "you-redesign",
  "discovery",
  "inbox-redesign",
  "chat-redesign",
  "signin-redesign",
  "notice-redesign",
  "express-redesign",
] as const;
export type ScreenId = (typeof SCREEN_IDS)[number];

/** Reference devices from docs/15_NO_BID_DESIGN_RULES.md, plus the short-screen check. */
export const DEVICES = [
  { id: "iphone15pro", label: "iPhone 15 Pro", width: 393, height: 852 },
  { id: "s23ultra", label: "Galaxy S23 Ultra", width: 384, height: 824 },
  { id: "a51", label: "Galaxy A51", width: 412, height: 914 },
  { id: "short", label: "Short screen (700 px)", width: 393, height: 700 },
] as const;
export type DeviceId = (typeof DEVICES)[number]["id"];

export const BACKGROUND_SIZES = ["cover", "contain", "auto"] as const;

/** Design Playground only: the layout presets the preview can switch between. */
export const PRESET_IDS = ["classic", "compact", "spacious"] as const;
export type PresetId = (typeof PRESET_IDS)[number];

/** Design Playground only: a six-digit hex colour, such as #1a2b3c. */
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
export const hexColorSchema = z.string().regex(HEX_COLOR);

/** Design Playground only: colours for the Low, Medium and High intent levels. */
export const DEFAULT_TIER_COLORS = {
  low: "#94a3b8",
  medium: "#f59e0b",
  high: "#e11d48",
} as const;

const moduleSchema = z.object({
  id: z.enum(MODULE_IDS),
  visible: z.boolean(),
  placement: z.enum(["overlay", "flow"]).optional(),
  look: z.enum(["text", "pill", "outline"]).optional(),
  align: z.enum(["start", "center", "end"]).optional(),
  spaceBefore: z.number().min(0).max(6).optional(),
  scale: z.number().min(0.5).max(2).optional(),
});

const copyKeys = Object.keys(COPY.standard) as [CopyKey, ...CopyKey[]];

/** Design Playground only: a mock profile used by the Discovery and You redesign screens. */
const redesignProfileSchema = z.object({
  name: z.string(),
  age: z.string(),
  city: z.string(),
  bio: z.string(),
  interests: z.array(z.string()),
  lookingFor: z.string(),
});
export type RedesignProfile = z.infer<typeof redesignProfileSchema>;

/** Design Playground only: ring segment lengths (1–100). */
const redesignRingSchema = z.object({
  compat: z.number().min(1).max(100),
  lifestyle: z.number().min(1).max(100),
  interests: z.number().min(1).max(100),
  values: z.number().min(1).max(100),
});
export type RedesignRing = z.infer<typeof redesignRingSchema>;

const redesignSchema = z.object({
  /** Mock person shown in the Discovery redesign screen. */
  discoverProfile: redesignProfileSchema.default({
    name: "Howie B",
    age: "28",
    city: "London",
    bio: "Music obsessive, coffee perfectionist and weekend explorer. Looking for someone who's curious, kind and up for real conversations.",
    interests: ["Live Music", "Vinyl Records", "Specialty Coffee", "City Walks", "Photography"],
    lookingFor: "",
  }),
  /** Your own profile as shown in the You redesign screen preview. */
  youProfile: redesignProfileSchema.default({
    name: "Sarah",
    age: "26",
    city: "Brighton",
    bio: "Coffee enthusiast, sea swimmer and weekend hiker. Looking for someone to share adventures and quiet Sundays with.",
    interests: ["Hiking", "Swimming", "Coffee", "Live Music", "Travel"],
    lookingFor: "A kind, active partner with a good sense of humour to explore new places and experiences.",
  }),
  /** Ring segment lengths for redesign screens (shared by Discovery and You). */
  ring: redesignRingSchema.default({ compat: 92, lifestyle: 60, interests: 35, values: 78 }),
  /** Hidden sections per sectionKey (e.g. "discovery:A"). */
  hiddenSections: z.record(z.string(), z.array(z.string())).default({}),
});

export const playgroundSchema = z.object({
  version: z.literal(1),
  /** Which screen and device the preview shows. */
  view: z.object({
    screen: z.enum(SCREEN_IDS),
    device: z.enum(DEVICES.map((d) => d.id) as [DeviceId, ...DeviceId[]]),
  }),
  /** Theme Agent: every CSS custom property, the background, and the palette in use. */
  theme: z.object({
    tokens: z.record(z.string(), z.string()),
    background: z.object({
      image: z.string().nullable(),
      size: z.enum(BACKGROUND_SIZES),
      position: z.string(),
      /** 0 to 1: how strongly the image shows over the background colour. */
      opacity: z.number().min(0).max(1),
    }),
    paletteId: z.string().nullable(),
    /** The palette the colours started from. Per-colour Reset returns to it, also when Custom. */
    basePaletteId: z.string().default("warm-paper"),
  }),
  /** Layout Agent: module order and per-module settings. */
  /**
   * Layout Agent: module order and per-module settings, plus the saved order of the draggable
   * sections on each redesign screen (keyed "screen:variation", see section-order.ts). An older save
   * without `screens` loads with none, so every screen opens in its default order.
   */
  layout: z.object({
    modules: z.array(moduleSchema),
    screens: z.record(z.string(), z.array(z.string())).default({}),
  }),
  /** Typography Agent: copy edits (by key) and whether click-to-edit is on. */
  type: z.object({
    copy: z.partialRecord(z.enum(copyKeys), z.string()),
    editing: z.boolean(),
  }),
  /** Icon Agent: the active set and per-slot choices. */
  icons: z.object({
    setId: z.string(),
    overrides: z.partialRecord(z.enum(ICON_SLOTS), z.string()),
    /** Icon size as a multiple of the text it sits in, and the Lucide stroke width. */
    size: z.number().min(0.75).max(2).default(1),
    strokeWidth: z.number().min(1).max(3).default(2),
  }),
  /** UX Agent: warnings the user chose to keep. */
  ux: z.object({ acknowledged: z.array(z.string()) }),
  /** Design Playground only: the colour of each intent level. Old saves load with the defaults. */
  tierColors: z
    .object({ low: hexColorSchema, medium: hexColorSchema, high: hexColorSchema })
    .default({ ...DEFAULT_TIER_COLORS }),
  /** Design Playground only: the active layout preset. Old saves load as "classic". */
  preset: z.enum(PRESET_IDS).default("classic"),
  /** Design Playground only: mock data and state for the redesign screens. Old saves load with defaults. */
  redesign: redesignSchema.default(() => redesignSchema.parse({})),
});

export type PlaygroundState = z.infer<typeof playgroundSchema>;
export type BackgroundState = PlaygroundState["theme"]["background"];

export function defaultState(): PlaygroundState {
  return {
    version: 1,
    view: { screen: "discovery", device: "iphone15pro" },
    theme: {
      tokens: { ...DEFAULT_TOKENS },
      background: { image: null, size: "cover", position: "center", opacity: 1 },
      paletteId: LIVE_PALETTE_ID,
      basePaletteId: LIVE_PALETTE_ID,
    },
    layout: { modules: DEFAULT_MODULES.map((config) => ({ ...config })), screens: {} },
    type: { copy: {}, editing: false },
    icons: {
      setId: LIVE_ICONS.setId,
      overrides: { ...LIVE_ICONS.overrides },
      size: LIVE_ICONS.size,
      strokeWidth: LIVE_ICONS.strokeWidth,
    },
    ux: { acknowledged: [] },
    // Design Playground only
    tierColors: { ...DEFAULT_TIER_COLORS },
    preset: "classic",
    redesign: redesignSchema.parse({}),
  };
}

export type { ModuleConfig, IconSlotId };
