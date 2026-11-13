/**
 * Design Playground only: reads the design the owner published (already validated on the server)
 * into the few things the live app can apply today: colour and other tokens, the Low / Medium / High
 * colours, the profile card module order and the layout preset. Anything malformed is skipped, so a
 * bad design can never break a screen. No imports, so tests can load it directly.
 */
export type PublishedLook = {
  tokens: Record<string, string>;
  tierColors: { low: string; medium: string; high: string } | null;
  modules: Record<string, unknown>[] | null;
  /** Layout preset (spacing only). Null when missing or not one of the three known presets. */
  preset: "classic" | "compact" | "spacious" | null;
  /** Icon set, per-slot choices, size and stroke. Null when missing or any part is out of range. */
  icons: PublishedIcons | null;
};

export type PublishedIcons = {
  setId: string;
  overrides: Record<string, string>;
  size: number;
  strokeWidth: number;
};

const PRESET_NAMES = ["classic", "compact", "spacious"] as const;

const HEX = /^#[0-9a-fA-F]{6}$/;
/** Same rule as Import: short, and nothing that could escape a CSS value. */
const safeValue = (value: string) =>
  value.length <= 300 && !/[{};<>\\]|url\(|expression\(|@import/i.test(value);

/** Icon slot and icon names: short slugs only. */
const isSlug = (value: string) => value.length <= 40 && /^[a-z0-9._-]+$/i.test(value);

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const inRange = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;

export function readPublished(
  designJson: string,
  moduleIds: readonly string[],
  iconSetIds: readonly string[],
): PublishedLook | null {
  let design: unknown;
  try {
    design = JSON.parse(designJson);
  } catch {
    return null;
  }
  if (!isRecord(design)) return null;

  const tokens: Record<string, string> = {};
  const rawTokens =
    isRecord(design.theme) && isRecord(design.theme.tokens) ? design.theme.tokens : {};
  for (const [name, value] of Object.entries(rawTokens)) {
    if (/^--[a-z0-9-]+$/.test(name) && typeof value === "string" && safeValue(value))
      tokens[name] = value;
  }

  let tierColors: PublishedLook["tierColors"] = null;
  if (isRecord(design.tierColors)) {
    const { low, medium, high } = design.tierColors;
    if ([low, medium, high].every((c) => typeof c === "string" && HEX.test(c))) {
      tierColors = { low: low as string, medium: medium as string, high: high as string };
    }
  }

  let modules: PublishedLook["modules"] = null;
  const layout = isRecord(design.layout) ? design.layout : null;
  if (layout && Array.isArray(layout.modules)) {
    const seen = new Set<string>();
    const list: Record<string, unknown>[] = [];
    for (const m of layout.modules) {
      if (!isRecord(m) || typeof m.id !== "string" || !moduleIds.includes(m.id)) continue;
      if (typeof m.visible !== "boolean" || seen.has(m.id)) continue;
      seen.add(m.id);
      list.push(m);
    }
    if (list.length > 0) modules = list;
  }
  const preset = PRESET_NAMES.find((name) => name === design.preset) ?? null;

  let icons: PublishedIcons | null = null;
  const rawIcons = isRecord(design.icons) ? design.icons : null;
  if (
    rawIcons &&
    typeof rawIcons.setId === "string" &&
    iconSetIds.includes(rawIcons.setId) &&
    inRange(rawIcons.size, 0.5, 2) &&
    inRange(rawIcons.strokeWidth, 0.5, 4)
  ) {
    const overrides: Record<string, string> = {};
    const rawOverrides = isRecord(rawIcons.overrides) ? rawIcons.overrides : {};
    for (const [slot, name] of Object.entries(rawOverrides)) {
      if (isSlug(slot) && typeof name === "string" && isSlug(name)) overrides[slot] = name;
    }
    icons = {
      setId: rawIcons.setId,
      overrides,
      size: rawIcons.size,
      strokeWidth: rawIcons.strokeWidth,
    };
  }
  return { tokens, tierColors, modules, preset, icons };
}
