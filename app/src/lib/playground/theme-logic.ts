/**
 * Pure theme helpers for the playground: hex input rules, the contrast checks shown beside each
 * colour, background presets, image sizing. No React and no browser APIs, so node's test runner
 * can load this file (see scripts/playground-theme.test.mjs).
 */
import { contrastRatio } from "./color.ts";

/** "#abc", "abc", "#AABBCC" to "#aabbcc". Null when the text is not a hex colour. */
export function normalizeHex(input: string): string | null {
  const text = input.trim().replace(/^#/, "");
  if (!/^([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(text)) return null;
  const full = text.length === 3 ? text.replace(/./g, (c) => c + c) : text;
  return `#${full.toLowerCase()}`;
}

// ---------------------------------------------------------------------------------------
// Contrast checks
// ---------------------------------------------------------------------------------------

export type ContrastRule = {
  /** Text colour token. */
  fg: string;
  /** Colour behind it. */
  bg: string;
  /** Minimum ratio: 4.5 for text (AA), 3 for large shapes and accents. */
  min: 4.5 | 3;
  label: string;
};

/** Every pairing the playground cares about (same list the palettes are tested against). */
export const CONTRAST_RULES: ContrastRule[] = [
  { fg: "--color-ink", bg: "--color-bg", min: 4.5, label: "Ink on background" },
  { fg: "--color-ink", bg: "--color-surface", min: 4.5, label: "Ink on surface" },
  { fg: "--color-muted", bg: "--color-bg", min: 4.5, label: "Muted text on background" },
  { fg: "--color-muted", bg: "--color-surface", min: 4.5, label: "Muted text on surface" },
  { fg: "--color-accent-ink", bg: "--color-accent", min: 4.5, label: "Text on accent" },
  { fg: "--color-accent", bg: "--color-bg", min: 3, label: "Accent on background" },
];

export type ContrastCheck = ContrastRule & { ratio: number | null; pass: boolean };

/** The rules that involve one colour token, with their ratios for the given token values. */
export function contrastChecksFor(token: string, tokens: Record<string, string>): ContrastCheck[] {
  return CONTRAST_RULES.filter((rule) => rule.fg === token || rule.bg === token).map((rule) => {
    const ratio = contrastRatio(tokens[rule.fg] ?? "", tokens[rule.bg] ?? "");
    return { ...rule, ratio, pass: ratio != null && ratio >= rule.min };
  });
}

export function formatRatio(ratio: number | null): string {
  return ratio == null ? "n/a" : `${(Math.floor(ratio * 100) / 100).toFixed(2)}:1`;
}

// ---------------------------------------------------------------------------------------
// Background
// ---------------------------------------------------------------------------------------

export const POSITIONS = [
  { value: "left top", label: "top left" },
  { value: "center top", label: "top centre" },
  { value: "right top", label: "top right" },
  { value: "left center", label: "middle left" },
  { value: "center", label: "centre" },
  { value: "right center", label: "middle right" },
  { value: "left bottom", label: "bottom left" },
  { value: "center bottom", label: "bottom centre" },
  { value: "right bottom", label: "bottom right" },
] as const;

/** Saved positions may be written either way round ("top left"); the grid shows both. */
export function samePosition(a: string, b: string): boolean {
  const key = (value: string) => {
    const words = value.trim().toLowerCase().split(/\s+/);
    if (words.length === 1) words.push("center");
    const [x, y] = words;
    const vertical = (w: string) => w === "top" || w === "bottom";
    return vertical(x) ? `${y} ${x}` : `${x} ${y}`;
  };
  const norm = (value: string) => key(value).replace(/^center center$/, "center");
  return norm(a) === norm(b);
}

export const IMAGE_MAX_SIDE = 1000;
export const IMAGE_MAX_BYTES = 300 * 1024;
/** Tried in order until the picture fits: [longest side, JPEG quality]. */
export const IMAGE_ATTEMPTS: readonly (readonly [number, number])[] = [
  [1000, 0.7],
  [1000, 0.55],
  [800, 0.5],
  [640, 0.45],
  [480, 0.4],
];

/** Scale to fit inside max x max, never upscaling. */
export function fitWithin(
  width: number,
  height: number,
  max: number,
): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** Rough stored size of a data URL, in bytes. */
export function dataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(",");
  if (comma < 0) return dataUrl.length;
  const body = dataUrl.slice(comma + 1);
  if (!/;base64$/.test(dataUrl.slice(0, comma))) return body.length;
  const padding = body.endsWith("==") ? 2 : body.endsWith("=") ? 1 : 0;
  return Math.floor((body.length * 3) / 4) - padding;
}

const svgUrl = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1600" preserveAspectRatio="xMidYMid slice">${body}</svg>`;

export type BackgroundPreset = { id: string; label: string; image: string };

/**
 * Generated backgrounds. All are soft and partly transparent so they sit over the background
 * colour of any palette without hurting the text on top of it.
 */
export const BACKGROUND_PRESETS: BackgroundPreset[] = [
  {
    id: "glow",
    label: "Warm glow",
    image: svgUrl(
      svg(
        `<defs><radialGradient id="a" cx="20%" cy="12%" r="70%"><stop offset="0" stop-color="#ffb787" stop-opacity=".55"/><stop offset="1" stop-color="#ffb787" stop-opacity="0"/></radialGradient>` +
          `<radialGradient id="b" cx="85%" cy="88%" r="75%"><stop offset="0" stop-color="#f06a8c" stop-opacity=".4"/><stop offset="1" stop-color="#f06a8c" stop-opacity="0"/></radialGradient></defs>` +
          `<rect width="900" height="1600" fill="url(#a)"/><rect width="900" height="1600" fill="url(#b)"/>`,
      ),
    ),
  },
  {
    id: "dusk-wash",
    label: "Dusk wash",
    image: svgUrl(
      svg(
        `<defs><linearGradient id="g" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#8e9cff" stop-opacity=".5"/><stop offset=".55" stop-color="#c9a7f0" stop-opacity=".3"/><stop offset="1" stop-color="#ffc2a6" stop-opacity=".45"/></linearGradient></defs>` +
          `<rect width="900" height="1600" fill="url(#g)"/>`,
      ),
    ),
  },
  {
    id: "dots",
    label: "Soft dots",
    image: svgUrl(
      svg(
        `<defs><pattern id="p" width="60" height="60" patternUnits="userSpaceOnUse"><circle cx="30" cy="30" r="4" fill="#000" fill-opacity=".09"/></pattern></defs>` +
          `<rect width="900" height="1600" fill="url(#p)"/>`,
      ),
    ),
  },
  {
    id: "waves",
    label: "Gentle waves",
    image: svgUrl(
      svg(
        `<defs><pattern id="w" width="120" height="48" patternUnits="userSpaceOnUse"><path d="M0 24 Q30 4 60 24 T120 24" fill="none" stroke="#000" stroke-opacity=".08" stroke-width="2"/></pattern></defs>` +
          `<rect width="900" height="1600" fill="url(#w)"/>`,
      ),
    ),
  },
];
