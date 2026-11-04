/**
 * The playground's CSS custom property set. Every token the playground can change is listed
 * here once: name, label, group, kind and default. The first block matches the brief and the
 * `@theme` in src/styles.css; the "added" tokens are extra hooks the screens read.
 */
export type TokenKind = "color" | "length" | "font" | "number" | "weight" | "ease";
export type TokenGroup = "colour" | "type" | "space" | "radius" | "size";

export type TokenDef = {
  name: string;
  label: string;
  group: TokenGroup;
  kind: TokenKind;
  default: string;
  /** For length and number tokens. Lengths are in `unit`. */
  min?: number;
  max?: number;
  step?: number;
  unit?: "rem" | "px" | "";
  /** True for tokens added beyond the original brief. */
  added?: boolean;
};

export const TOKEN_DEFS: TokenDef[] = [
  { name: "--color-bg", label: "Background", group: "colour", kind: "color", default: "#12141c" },
  { name: "--color-surface", label: "Surface", group: "colour", kind: "color", default: "#1c202c" },
  { name: "--color-ink", label: "Ink (text)", group: "colour", kind: "color", default: "#eceef6" },
  { name: "--color-muted", label: "Muted text", group: "colour", kind: "color", default: "#a6adc2" },
  { name: "--color-accent", label: "Accent", group: "colour", kind: "color", default: "#99a9f5" },
  { name: "--color-accent-ink", label: "Text on accent", group: "colour", kind: "color", default: "#0f1220" },
  { name: "--color-line", label: "Lines", group: "colour", kind: "color", default: "#313849" },

  { name: "--font-sans", label: "Body font", group: "type", kind: "font", default: '"Source Sans 3", ui-sans-serif, system-ui, sans-serif' },
  { name: "--font-display", label: "Display font", group: "type", kind: "font", default: '"Fraunces", ui-serif, Georgia, serif' },
  { name: "--font-size-base", label: "Base size", group: "type", kind: "length", default: "1rem", min: 0.75, max: 1.5, step: 0.0625, unit: "rem" },
  { name: "--font-size-display", label: "Display size", group: "type", kind: "length", default: "2rem", min: 1.25, max: 3.5, step: 0.0625, unit: "rem" },
  { name: "--line-height", label: "Line height", group: "type", kind: "number", default: "1.5", min: 1, max: 2, step: 0.05, unit: "" },
  { name: "--font-weight-base", label: "Body weight", group: "type", kind: "weight", default: "400", min: 300, max: 700, step: 100, unit: "", added: true },
  { name: "--font-weight-display", label: "Display weight", group: "type", kind: "weight", default: "500", min: 300, max: 700, step: 100, unit: "", added: true },

  { name: "--space-xs", label: "Space XS", group: "space", kind: "length", default: "0.25rem", min: 0, max: 1, step: 0.0625, unit: "rem" },
  { name: "--space-sm", label: "Space S", group: "space", kind: "length", default: "0.5rem", min: 0, max: 1.5, step: 0.0625, unit: "rem" },
  { name: "--space-md", label: "Space M", group: "space", kind: "length", default: "1rem", min: 0, max: 2, step: 0.0625, unit: "rem" },
  { name: "--space-lg", label: "Space L", group: "space", kind: "length", default: "1.5rem", min: 0, max: 3, step: 0.0625, unit: "rem" },
  { name: "--module-gap", label: "Gap between modules", group: "space", kind: "length", default: "1rem", min: 0, max: 2, step: 0.0625, unit: "rem" },
  { name: "--module-padding", label: "Module padding", group: "space", kind: "length", default: "1.25rem", min: 0.5, max: 2.5, step: 0.0625, unit: "rem", added: true },
  { name: "--page-padding", label: "Page side padding", group: "space", kind: "length", default: "0.75rem", min: 0.5, max: 2.5, step: 0.0625, unit: "rem", added: true },

  { name: "--radius-sm", label: "Radius S", group: "radius", kind: "length", default: "0.75rem", min: 0, max: 1.5, step: 0.0625, unit: "rem" },
  { name: "--radius-md", label: "Radius M", group: "radius", kind: "length", default: "1rem", min: 0, max: 2, step: 0.0625, unit: "rem" },
  { name: "--radius-lg", label: "Radius L (cards)", group: "radius", kind: "length", default: "1.5rem", min: 0, max: 3, step: 0.0625, unit: "rem" },
  { name: "--radius-full", label: "Radius full (pills)", group: "radius", kind: "length", default: "9999px", min: 0, max: 9999, step: 1, unit: "px" },

  { name: "--photo-height", label: "Photo height", group: "size", kind: "length", default: "20rem", min: 8, max: 30, step: 0.25, unit: "rem" },
  { name: "--badge-padding-x", label: "Badge padding across", group: "size", kind: "length", default: "0.75rem", min: 0.25, max: 2, step: 0.0625, unit: "rem" },
  { name: "--badge-padding-y", label: "Badge padding down", group: "size", kind: "length", default: "0.125rem", min: 0, max: 1, step: 0.0625, unit: "rem" },
  { name: "--motion-duration", label: "Transition speed (seconds)", group: "size", kind: "number", default: "0.15", min: 0, max: 0.6, step: 0.05, unit: "", added: true },
  { name: "--motion-ease", label: "Transition easing", group: "size", kind: "ease", default: "cubic-bezier(0.4, 0, 0.2, 1)", added: true },
  { name: "--overlay-dim", label: "Dim behind sheets and dialogs", group: "size", kind: "number", default: "0.8", min: 0.4, max: 1, step: 0.05, unit: "", added: true },
];

export type TokenName = (typeof TOKEN_DEFS)[number]["name"];
export type TokenValues = Record<string, string>;

export const TOKEN_BY_NAME: Record<string, TokenDef> = Object.fromEntries(
  TOKEN_DEFS.map((def) => [def.name, def]),
);

export const DEFAULT_TOKENS: TokenValues = Object.fromEntries(
  TOKEN_DEFS.map((def) => [def.name, def.default]),
);

/** Tokens a palette can set: the seven colours. */
export const COLOR_TOKENS = TOKEN_DEFS.filter((def) => def.kind === "color").map((def) => def.name);

/** The scale tokens used for spacing. UX rules check these against a 4px grid. */
export const SPACE_TOKENS = ["--space-xs", "--space-sm", "--space-md", "--space-lg"] as const;

/** Parse "1.25rem" or "18px" into a number. Returns null if it is not a plain length. */
export function parseLength(value: string): number | null {
  const match = /^(-?\d*\.?\d+)(rem|px)?$/.exec(value.trim());
  return match ? Number(match[1]) : null;
}

/** Format a number back to a token value with the token's unit. */
export function formatToken(def: TokenDef, n: number): string {
  const rounded = Math.round(n * 10000) / 10000;
  return `${rounded}${def.unit ?? ""}`;
}
