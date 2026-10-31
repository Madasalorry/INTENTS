/**
 * Curated fonts for the playground's two font tokens (--font-sans and --font-display).
 * Pure: no imports, so node can test it. A font that is not installed falls back to the
 * generic family at the end of its stack, so the page stays readable offline.
 */
export type FontRole = "body" | "display";

export type FontOption = {
  id: string;
  label: string;
  /** The exact value written to the token. */
  stack: string;
  category: "sans" | "serif" | "system";
  /** Weights this font offers, inside the token range 300 to 700. */
  weights: number[];
  /** Google Fonts family parameter, e.g. "Inter:wght@300;400". Absent for system stacks. */
  google?: string;
};

const SANS_FALLBACK = "ui-sans-serif, system-ui, sans-serif";
const SERIF_FALLBACK = "ui-serif, Georgia, serif";

function sans(id: string, name: string, weights: number[], google: string): FontOption {
  return {
    id,
    label: name,
    stack: `"${name}", ${SANS_FALLBACK}`,
    category: "sans",
    weights,
    google,
  };
}
function serif(id: string, name: string, weights: number[], google: string): FontOption {
  return {
    id,
    label: name,
    stack: `"${name}", ${SERIF_FALLBACK}`,
    category: "serif",
    weights,
    google,
  };
}

const ALL = [300, 400, 500, 600, 700];
const wght = (weights: number[]) => `wght@${weights.join(";")}`;

const SYSTEM_SANS: FontOption = {
  id: "system-ui",
  label: "System UI",
  stack: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  category: "system",
  weights: [400, 500, 600, 700],
};
const SYSTEM_SERIF: FontOption = {
  id: "system-serif",
  label: "System serif (Georgia)",
  stack: 'ui-serif, Georgia, Cambria, "Times New Roman", serif',
  category: "system",
  weights: [400, 700],
};

/** Body fonts. The first is the app's current font. */
export const BODY_FONTS: FontOption[] = [
  sans("source-sans-3", "Source Sans 3", ALL, `Source+Sans+3:${wght(ALL)}`),
  SYSTEM_SANS,
  sans("inter", "Inter", ALL, `Inter:${wght(ALL)}`),
  sans("dm-sans", "DM Sans", ALL, `DM+Sans:${wght(ALL)}`),
  sans("work-sans", "Work Sans", ALL, `Work+Sans:${wght(ALL)}`),
  sans("space-grotesk", "Space Grotesk", ALL, `Space+Grotesk:${wght(ALL)}`),
  serif("lora", "Lora", [400, 500, 600, 700], `Lora:${wght([400, 500, 600, 700])}`),
  serif("merriweather", "Merriweather", [300, 400, 700], `Merriweather:${wght([300, 400, 700])}`),
  SYSTEM_SERIF,
];

/** Display (heading) fonts. The first is the app's current font. */
export const DISPLAY_FONTS: FontOption[] = [
  serif(
    "fraunces",
    "Fraunces",
    ALL,
    `Fraunces:opsz,wght@${ALL.map((w) => `9..144,${w}`).join(";")}`,
  ),
  serif("lora", "Lora", [400, 500, 600, 700], `Lora:${wght([400, 500, 600, 700])}`),
  serif(
    "playfair-display",
    "Playfair Display",
    [400, 500, 600, 700],
    `Playfair+Display:${wght([400, 500, 600, 700])}`,
  ),
  serif("merriweather", "Merriweather", [300, 400, 700], `Merriweather:${wght([300, 400, 700])}`),
  serif("cormorant-garamond", "Cormorant Garamond", ALL, `Cormorant+Garamond:${wght(ALL)}`),
  serif("dm-serif-display", "DM Serif Display", [400], "DM+Serif+Display"),
  sans("space-grotesk", "Space Grotesk", ALL, `Space+Grotesk:${wght(ALL)}`),
  sans("inter", "Inter", ALL, `Inter:${wght(ALL)}`),
  sans("dm-sans", "DM Sans", ALL, `DM+Sans:${wght(ALL)}`),
  SYSTEM_SERIF,
  SYSTEM_SANS,
];

export const FONT_TOKEN: Record<FontRole, string> = {
  body: "--font-sans",
  display: "--font-display",
};
export const WEIGHT_TOKEN: Record<FontRole, string> = {
  body: "--font-weight-base",
  display: "--font-weight-display",
};

export function fontsFor(role: FontRole): FontOption[] {
  return role === "body" ? BODY_FONTS : DISPLAY_FONTS;
}

/** The option whose stack equals the token value, or undefined for a custom or imported value. */
export function findFont(role: FontRole, value: string | undefined): FontOption | undefined {
  if (!value) return undefined;
  const wanted = value.trim();
  return fontsFor(role).find((font) => font.stack === wanted);
}

/** The first family name in a stack, without quotes. "" when the stack is empty. */
export function primaryFamily(stack: string): string {
  const first = stack.split(",")[0]?.trim() ?? "";
  return first.replace(/^["']|["']$/g, "");
}

/** The weight to use after a font change: the current one if offered, else the nearest. */
export function nearestWeight(weights: number[], wanted: number): number {
  if (weights.length === 0) return wanted;
  return weights.reduce(
    (best, w) => (Math.abs(w - wanted) < Math.abs(best - wanted) ? w : best),
    weights[0],
  );
}

export function googleFontsUrl(option: FontOption): string | null {
  return option.google
    ? `https://fonts.googleapis.com/css2?family=${option.google}&display=swap`
    : null;
}

const linkId = (option: FontOption) => `pg-font-${option.id}`;

/**
 * Adds one stylesheet link for a Google font, once. Safe on the server and offline: it
 * never throws, and a failed request leaves the fallback stack in charge.
 */
export function loadFont(option: FontOption): void {
  const url = googleFontsUrl(option);
  if (!url || typeof document === "undefined") return;
  try {
    const id = linkId(option);
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = url;
    link.setAttribute("data-playground-font", option.id);
    document.head.appendChild(link);
  } catch {
    // Fonts are decoration. Ignore.
  }
}

/**
 * Load whatever fonts the saved tokens name. Call on mount and whenever tokens change.
 * The app's own fonts at the default weight are already loaded by the page, so they are skipped.
 */
export function ensureFontsLoaded(tokens: Record<string, string>): void {
  for (const role of ["body", "display"] as const) {
    const font = findFont(role, tokens[FONT_TOKEN[role]]);
    if (!font) continue;
    const isAppFont = font === fontsFor(role)[0];
    if (isAppFont && (tokens[WEIGHT_TOKEN[role]] ?? "400") === "400") continue;
    loadFont(font);
  }
}

/**
 * Resolves true when the font is usable now (loaded, installed, or a system stack), false when
 * the browser is showing a fallback, for example offline.
 */
export async function isFontUsable(
  option: FontOption | undefined,
  weight: number,
): Promise<boolean> {
  if (!option || option.category === "system" || typeof document === "undefined") return true;
  if (!("fonts" in document)) return true;
  const family = `"${primaryFamily(option.stack)}"`;
  try {
    await document.fonts.load(`${weight} 1em ${family}`, "Aa");
    return document.fonts.check(`${weight} 1em ${family}`, "Aa");
  } catch {
    return false;
  }
}
