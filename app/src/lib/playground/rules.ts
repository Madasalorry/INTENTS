// Pure UX checks for the design playground. `import type` only for project types and
// explicit .ts extensions for runtime imports, so node can load this file in tests.
import { COPY } from "../copy.ts";
import { contrastRatio, hslToRgb, parseHex, rgbToHsl, toHex } from "./color.ts";
import { DEFAULT_TOKENS } from "./tokens.ts";
import type { PlaygroundState } from "./types";

export type Severity = "locked" | "warn" | "info";

/** One finding from the UX checks. `fix` returns the state change that would resolve it. */
export type Violation = {
  /** Stable id, so acknowledging one survives reloads. */
  id: string;
  severity: Severity;
  /** Which rule: e.g. "A6 badges are words", "AA contrast", "spacing scale". */
  rule: string;
  message: string;
  /** Where to look: a token name, a module id or a copy key. */
  target?: string;
  fix?: { label: string; apply: (state: PlaygroundState) => Partial<PlaygroundState> };
};

/* ---------------------------------------------------------------------------------------
 * Tunable constants
 * ------------------------------------------------------------------------------------- */

export const THRESHOLDS = {
  textContrast: 4.5,
  largeContrast: 3,
  /** Contrast within this margin above the limit is reported as info. */
  nearMargin: 0.2,
  /** The spacing grid: 4 px. */
  gridRem: 0.25,
  baseMinRem: 0.875,
  baseMaxRem: 1.25,
  displayOverBase: 1.25,
  lineHeightMin: 1.3,
  lineHeightMax: 1.8,
  badgePaddingMinRem: 0.125,
  scaleMin: 0.75,
  scaleMax: 1.5,
  /** Colour harmony. */
  harmonyHueClose: 20,
  harmonyLightnessClose: 15,
  harmonyMinSaturation: 10,
  saturationSpreadMax: 70,
} as const;

/** Icon ids and set ids that read as medals, scores or meters (docs/15 A6). */
const FORBIDDEN_ICON_WORDS = [
  "star",
  "flame",
  "crown",
  "trophy",
  "medal",
  "award",
  "gauge",
  "bar-chart",
  "chart-bar",
  "meter",
  "speedometer",
  "thermometer",
  "fire",
  "podium",
];
const FORBIDDEN_ICON_GLYPHS = /[★☆✪⭐🌟🔥👑🏆🥇🥈🥉🏅🎖📊📈♛]/u;
const FORBIDDEN_ICON_PATTERN = new RegExp(
  `(?<![a-z])(?:${FORBIDDEN_ICON_WORDS.join("|")})s?(?![a-z])`,
  "i",
);
/** Slots that show the interest badge or the intent label. */
const BADGE_ICON_SLOTS = ["interest", "intent"];

/** The locked badge words (docs/12 and docs/15 A6). */
const LOCKED_BADGE_WORDS: Record<string, string> = {
  levelStandard: "Interested",
  levelHigh: "Highly interested",
  levelStrong: "Strong interest",
};

/** Copy keys the recipient can see: no numbers, percentages or token costs (docs/15 A1, A8). */
const RECIPIENT_KEYS: readonly string[] = [
  "levelStandard",
  "levelHigh",
  "levelStrong",
  "youBadgeLine",
  "tierLow",
  "tierMedium",
  "tierHigh",
  "inboxEmpty",
  "openProfile",
  "expressInterestBack",
  "block",
  "report",
  "reportDone",
  "matchTitle",
  "matchSub",
  "chatEmpty",
  "unmatch",
  "chatRemoved",
  "flag",
  "flagged",
  "flaggedNote",
  "messagePlaceholder",
  "sayHello",
  "openChat",
  "notForMe",
  "interestsLine",
  "galleryInitialFallback",
  "discoverEmpty",
];

/** docs/12_COPY_RULES.md, "Words we do not use" (Seen and Read live in TIME_WORDS). */
const BANNED_WORDS: { label: string; pattern: RegExp }[] = [
  { label: "Boost", pattern: /\bboost(?:s|ed|ing)?\b/i },
  { label: "Super", pattern: /\bsuper\b/i },
  { label: "Rose", pattern: /\brose\b/i },
  { label: "Gold", pattern: /\bgold(?:en)?\b/i },
  { label: "Silver", pattern: /\bsilver\b/i },
  { label: "Bronze", pattern: /\bbronze\b/i },
  { label: "Premium", pattern: /\bpremium\b/i },
  { label: "Maximum", pattern: /\bmaximum\b/i },
  { label: "Top", pattern: /\btop\b/i },
  { label: "Bid", pattern: /\bbid(?:s|ding)?\b/i },
  { label: "Spent", pattern: /\bspent\b/i },
  { label: "last tokens", pattern: /\blast tokens?\b/i },
  { label: "Waiting for your reply", pattern: /\bwaiting for (?:your|a) (?:reply|response)\b/i },
  { label: "You owe", pattern: /\byou owe\b/i },
  { label: "Don't miss out", pattern: /\bdon['’]?t miss out\b/i },
  { label: "Last chance", pattern: /\blast chance\b/i },
];

/** Countdowns, timers and reading or presence wording (docs/15 A4, A5). */
const TIME_WORDS: { label: string; pattern: RegExp }[] = [
  { label: "countdown", pattern: /\bcount-?downs?\b/i },
  { label: "timer", pattern: /\btimers?\b/i },
  { label: "Seen", pattern: /\bseen\b/i },
  { label: "Read", pattern: /\bread\b/i },
  { label: "time left", pattern: /\b(?:time|hours?|days?|minutes?) left\b/i },
  { label: "expires in", pattern: /\bexpir(?:es|ing) in\b/i },
  { label: "hurry", pattern: /\bhurry\b/i },
  { label: "running out", pattern: /\brunning out\b/i },
];

/* ---------------------------------------------------------------------------------------
 * Helpers
 * ------------------------------------------------------------------------------------- */

const EPS = 1e-6;
const round4 = (n: number) => Math.round(n * 10000) / 10000;
const remText = (n: number) => `${round4(n)}rem`;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** "1.25rem" or "18px" to rem. Unit-less numbers count as rem. Null if not a plain length. */
export function toRem(value: string | undefined): number | null {
  if (value == null) return null;
  const match = /^(-?\d*\.?\d+)(rem|px)?$/.exec(value.trim());
  if (!match) return null;
  const n = Number(match[1]);
  return match[2] === "px" ? n / 16 : n;
}

export function onGrid(rem: number): boolean {
  const steps = rem / THRESHOLDS.gridRem;
  return Math.abs(steps - Math.round(steps)) < 1e-4;
}

const snapGrid = (rem: number) => Math.round(rem / THRESHOLDS.gridRem) * THRESHOLDS.gridRem;

/** Floors to two decimals so "4.49" is never shown as "4.5". */
const ratioText = (ratio: number) => `${(Math.floor(ratio * 100) / 100).toFixed(2)}:1`;

function withTokens(
  state: PlaygroundState,
  patch: Record<string, string>,
): Partial<PlaygroundState> {
  return { theme: { ...state.theme, tokens: { ...state.theme.tokens, ...patch } } };
}

function withModules(
  state: PlaygroundState,
  modules: PlaygroundState["layout"]["modules"],
): Partial<PlaygroundState> {
  return { layout: { ...state.layout, modules } };
}

function withoutCopy(state: PlaygroundState, key: string): Partial<PlaygroundState> {
  const copy: Record<string, string | undefined> = { ...state.type.copy };
  delete copy[key];
  return { type: { ...state.type, copy: copy as PlaygroundState["type"]["copy"] } };
}

/**
 * Moves the HSL lightness of `fg` the least that makes `test(candidate)` true. Tries both
 * directions and returns the closer success, or null when neither works.
 */
function nudgeLightness(fg: string, test: (candidate: string) => boolean): string | null {
  const rgb = parseHex(fg);
  if (!rgb) return null;
  const hsl = rgbToHsl(rgb);
  let best: { hex: string; delta: number } | null = null;
  for (const dir of [1, -1]) {
    for (let step = 1; step <= 400; step += 1) {
      const l = hsl.l + dir * step * 0.25;
      if (l < 0 || l > 100) break;
      const hex = toHex(hslToRgb({ ...hsl, l }));
      if (test(hex)) {
        if (!best || step * 0.25 < best.delta) best = { hex, delta: step * 0.25 };
        break;
      }
    }
  }
  return best ? best.hex : null;
}

/* ---------------------------------------------------------------------------------------
 * Rule groups
 * ------------------------------------------------------------------------------------- */

const CONTRAST_PAIRS: {
  id: string;
  fg: string;
  bg: string;
  min: number;
  label: string;
}[] = [
  {
    id: "ink-bg",
    fg: "--color-ink",
    bg: "--color-bg",
    min: THRESHOLDS.textContrast,
    label: "Text on the background",
  },
  {
    id: "ink-surface",
    fg: "--color-ink",
    bg: "--color-surface",
    min: THRESHOLDS.textContrast,
    label: "Text on cards",
  },
  {
    id: "muted-bg",
    fg: "--color-muted",
    bg: "--color-bg",
    min: THRESHOLDS.textContrast,
    label: "Muted text on the background",
  },
  {
    id: "muted-surface",
    fg: "--color-muted",
    bg: "--color-surface",
    min: THRESHOLDS.textContrast,
    label: "Muted text on cards",
  },
  {
    id: "accent-ink-accent",
    fg: "--color-accent-ink",
    bg: "--color-accent",
    min: THRESHOLDS.textContrast,
    label: "Text on the accent colour",
  },
  {
    id: "accent-bg",
    fg: "--color-accent",
    bg: "--color-bg",
    min: THRESHOLDS.largeContrast,
    label: "Accent against the background",
  },
  {
    id: "accent-surface",
    fg: "--color-accent",
    bg: "--color-surface",
    min: THRESHOLDS.largeContrast,
    label: "Large display text in the accent colour on cards",
  },
];

function checkContrast(state: PlaygroundState): Violation[] {
  const tokens = state.theme.tokens;
  const out: Violation[] = [];
  for (const pair of CONTRAST_PAIRS) {
    const fg = tokens[pair.fg];
    const bg = tokens[pair.bg];
    if (fg == null || bg == null) continue;
    const ratio = contrastRatio(fg, bg);
    if (ratio == null) continue;
    if (ratio >= pair.min) {
      if (ratio < pair.min + THRESHOLDS.nearMargin) {
        out.push({
          id: `contrast-near:${pair.id}`,
          severity: "info",
          rule: "AA contrast",
          message: `${pair.label} is ${ratioText(ratio)}, only just above the ${pair.min}:1 limit. A small change could fail.`,
          target: pair.fg,
        });
      }
      continue;
    }
    const nudged = nudgeLightness(fg, (hex) => (contrastRatio(hex, bg) ?? 0) >= pair.min);
    const large = pair.min === THRESHOLDS.largeContrast;
    out.push({
      id: `contrast:${pair.id}`,
      severity: "warn",
      rule: "AA contrast",
      message: `${pair.label} is ${ratioText(ratio)}. WCAG AA needs ${pair.min}:1${large ? " for large text and controls" : ""}.`,
      target: pair.fg,
      fix: nudged
        ? {
            label: `Set ${pair.fg.replace("--color-", "")} to ${nudged}`,
            apply: (s) => withTokens(s, { [pair.fg]: nudged }),
          }
        : undefined,
    });
  }
  return out;
}

function checkSpacing(state: PlaygroundState): Violation[] {
  const tokens = state.theme.tokens;
  const out: Violation[] = [];

  // Scale order: xs < sm < md < lg, strictly.
  const scale = ["--space-xs", "--space-sm", "--space-md", "--space-lg"] as const;
  const values = scale.map((name) => toRem(tokens[name]));
  if (values.every((v) => v != null)) {
    const v = values as number[];
    const ordered = v.every((n, i) => i === 0 || n > v[i - 1] + EPS);
    if (!ordered) {
      out.push({
        id: "spacing:order",
        severity: "warn",
        rule: "Spacing scale",
        message: `Space XS, S, M and L must grow in order. They are ${v.map(remText).join(", ")} now.`,
        target: "--space-*",
        fix: {
          label: "Sort and space them out",
          apply: (s) => {
            const sorted = scale
              .map((name) => toRem(s.theme.tokens[name]) ?? 0)
              .sort((a, b) => a - b)
              .map(snapGrid);
            for (let i = 1; i < sorted.length; i += 1) {
              if (sorted[i] <= sorted[i - 1] + EPS) sorted[i] = sorted[i - 1] + THRESHOLDS.gridRem;
            }
            return withTokens(
              s,
              Object.fromEntries(scale.map((name, i) => [name, remText(sorted[i])])),
            );
          },
        },
      });
    }
  }

  // 4 px grid.
  for (const name of [...scale, "--module-gap", "--module-padding", "--page-padding"]) {
    const rem = toRem(tokens[name]);
    if (rem == null || onGrid(rem)) continue;
    const snapped = snapGrid(rem);
    out.push({
      id: `spacing:grid:${name}`,
      severity: "warn",
      rule: "Spacing scale",
      message: `${name} is ${remText(rem)}, which is off the 4 px grid (steps of 0.25rem).`,
      target: name,
      fix: {
        label: `Snap to ${remText(snapped)}`,
        apply: (s) => withTokens(s, { [name]: remText(snapped) }),
      },
    });
  }

  // Radii: sm < md < lg.
  const radii = ["--radius-sm", "--radius-md", "--radius-lg"] as const;
  const rv = radii.map((name) => toRem(tokens[name]));
  if (rv.every((n) => n != null)) {
    const r = rv as number[];
    if (!r.every((n, i) => i === 0 || n > r[i - 1] + EPS)) {
      out.push({
        id: "radius:order",
        severity: "warn",
        rule: "Radius scale",
        message: `Radius S, M and L must grow in order. They are ${r.map(remText).join(", ")} now.`,
        target: "--radius-*",
        fix: {
          label: "Sort and space them out",
          apply: (s) => {
            const sorted = radii
              .map((name) => toRem(s.theme.tokens[name]) ?? 0)
              .sort((a, b) => a - b);
            for (let i = 1; i < sorted.length; i += 1) {
              if (sorted[i] <= sorted[i - 1] + EPS) sorted[i] = sorted[i - 1] + THRESHOLDS.gridRem;
            }
            return withTokens(
              s,
              Object.fromEntries(radii.map((name, i) => [name, remText(sorted[i])])),
            );
          },
        },
      });
    }
  }
  return out;
}

function checkModules(state: PlaygroundState): Violation[] {
  const out: Violation[] = [];
  const modules = state.layout.modules;
  const gap = toRem(state.theme.tokens["--module-gap"]) ?? 0;

  for (const m of modules) {
    if (m.spaceBefore != null && m.spaceBefore > 0) {
      const v = m.spaceBefore;
      const gapMultiple = gap > EPS && Math.abs(v / gap - Math.round(v / gap)) < 1e-4;
      if (!gapMultiple && !onGrid(v)) {
        const options = [snapGrid(v)];
        if (gap > EPS) options.push(Math.round(v / gap) * gap);
        const nearest = options.sort((a, b) => Math.abs(a - v) - Math.abs(b - v))[0];
        out.push({
          id: `module:space:${m.id}`,
          severity: "warn",
          rule: "Even module spacing",
          message: `Space above ${m.id} is ${remText(v)}. Use a multiple of the module gap (${remText(gap)}) or of 0.25rem.`,
          target: m.id,
          fix: {
            label: `Use ${remText(nearest)}`,
            apply: (s) =>
              withModules(
                s,
                s.layout.modules.map((x) =>
                  x.id === m.id ? { ...x, spaceBefore: round4(nearest) } : x,
                ),
              ),
          },
        });
      }
    }
    if (
      m.scale != null &&
      (m.scale < THRESHOLDS.scaleMin - EPS || m.scale > THRESHOLDS.scaleMax + EPS)
    ) {
      const clamped = clamp(m.scale, THRESHOLDS.scaleMin, THRESHOLDS.scaleMax);
      out.push({
        id: `module:scale:${m.id}`,
        severity: "warn",
        rule: "Even module spacing",
        message: `${m.id} is scaled to ${round4(m.scale)}x. Keep it between ${THRESHOLDS.scaleMin}x and ${THRESHOLDS.scaleMax}x so modules stay in proportion.`,
        target: m.id,
        fix: {
          label: `Set to ${clamped}x`,
          apply: (s) =>
            withModules(
              s,
              s.layout.modules.map((x) => (x.id === m.id ? { ...x, scale: clamped } : x)),
            ),
        },
      });
    }
  }

  // Mixed alignment across visible modules.
  const aligned = modules.filter((m) => m.visible && m.align != null);
  const kinds = new Set(aligned.map((m) => m.align));
  if (kinds.size > 1) {
    const counts = new Map<string, number>();
    for (const m of aligned)
      counts.set(m.align as string, (counts.get(m.align as string) ?? 0) + 1);
    const common = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0] as
      "start" | "center" | "end";
    out.push({
      id: "module:align",
      severity: "warn",
      rule: "Even module spacing",
      message: `Visible modules use mixed alignment (${[...kinds].join(", ")}). One alignment reads as one design.`,
      target: "layout",
      fix: {
        label: `Align all to ${common}`,
        apply: (s) =>
          withModules(
            s,
            s.layout.modules.map((x) =>
              x.visible && x.align != null ? { ...x, align: common } : x,
            ),
          ),
      },
    });
  }
  return out;
}

function checkType(state: PlaygroundState): Violation[] {
  const tokens = state.theme.tokens;
  const out: Violation[] = [];
  const base = toRem(tokens["--font-size-base"]);
  const display = toRem(tokens["--font-size-display"]);

  if (base != null && base < THRESHOLDS.baseMinRem - EPS) {
    out.push({
      id: "read:base-size",
      severity: "warn",
      rule: "Readability",
      message: `Base text is ${remText(base)}, below ${THRESHOLDS.baseMinRem}rem (14 px). Small text is hard to read on a phone.`,
      target: "--font-size-base",
      fix: {
        label: `Set to ${THRESHOLDS.baseMinRem}rem`,
        apply: (s) => withTokens(s, { "--font-size-base": remText(THRESHOLDS.baseMinRem) }),
      },
    });
  } else if (base != null && base > THRESHOLDS.baseMaxRem + EPS) {
    out.push({
      id: "type:base-range",
      severity: "warn",
      rule: "Type hierarchy",
      message: `Base text is ${remText(base)}. Keep it between ${THRESHOLDS.baseMinRem}rem and ${THRESHOLDS.baseMaxRem}rem.`,
      target: "--font-size-base",
      fix: {
        label: `Set to ${THRESHOLDS.baseMaxRem}rem`,
        apply: (s) => withTokens(s, { "--font-size-base": remText(THRESHOLDS.baseMaxRem) }),
      },
    });
  }

  if (base != null && display != null && display < base * THRESHOLDS.displayOverBase - EPS) {
    const target = Math.ceil((base * THRESHOLDS.displayOverBase) / 0.0625 - 1e-9) * 0.0625;
    out.push({
      id: "type:display-ratio",
      severity: "warn",
      rule: "Type hierarchy",
      message: `Display text (${remText(display)}) should be at least ${THRESHOLDS.displayOverBase}x the base (${remText(base)}), or headings stop standing out.`,
      target: "--font-size-display",
      fix: {
        label: `Set display to ${remText(target)}`,
        apply: (s) => withTokens(s, { "--font-size-display": remText(target) }),
      },
    });
  }

  const lh = Number(tokens["--line-height"]);
  if (tokens["--line-height"] != null && Number.isFinite(lh)) {
    if (lh < THRESHOLDS.lineHeightMin - EPS || lh > THRESHOLDS.lineHeightMax + EPS) {
      const clamped = clamp(lh, THRESHOLDS.lineHeightMin, THRESHOLDS.lineHeightMax);
      out.push({
        id: "type:line-height",
        severity: "warn",
        rule: "Type hierarchy",
        message: `Line height is ${round4(lh)}. Keep it between ${THRESHOLDS.lineHeightMin} and ${THRESHOLDS.lineHeightMax}.`,
        target: "--line-height",
        fix: {
          label: `Set to ${clamped}`,
          apply: (s) => withTokens(s, { "--line-height": String(clamped) }),
        },
      });
    }
  }

  for (const name of ["--font-sans", "--font-display"]) {
    if ((tokens[name] ?? "").trim() !== "") continue;
    out.push({
      id: `type:font-stack:${name}`,
      severity: "warn",
      rule: "Type hierarchy",
      message: `${name} is empty, so the browser picks a font for you. Give it a font stack with a fallback.`,
      target: name,
      fix: {
        label: "Restore the default stack",
        apply: (s) => withTokens(s, { [name]: DEFAULT_TOKENS[name] }),
      },
    });
  }

  for (const name of ["--badge-padding-x", "--badge-padding-y"]) {
    const rem = toRem(tokens[name]);
    if (rem == null || rem >= THRESHOLDS.badgePaddingMinRem - EPS) continue;
    out.push({
      id: `read:badge-padding:${name}`,
      severity: "warn",
      rule: "Readability",
      message: `Badge padding (${name}) is ${remText(rem)}. Under ${THRESHOLDS.badgePaddingMinRem}rem the badge text crowds its edge.`,
      target: name,
      fix: {
        label: `Set to ${THRESHOLDS.badgePaddingMinRem}rem`,
        apply: (s) => withTokens(s, { [name]: remText(THRESHOLDS.badgePaddingMinRem) }),
      },
    });
  }
  return out;
}

function checkHarmony(state: PlaygroundState): Violation[] {
  const tokens = state.theme.tokens;
  const out: Violation[] = [];
  const read = (name: string) => {
    const rgb = tokens[name] ? parseHex(tokens[name]) : null;
    return rgb ? rgbToHsl(rgb) : null;
  };
  const accent = read("--color-accent");
  const bg = read("--color-bg");
  if (
    accent &&
    bg &&
    accent.s >= THRESHOLDS.harmonyMinSaturation &&
    bg.s >= THRESHOLDS.harmonyMinSaturation
  ) {
    const dh = Math.abs(accent.h - bg.h);
    const hueDiff = Math.min(dh, 360 - dh);
    const lightDiff = Math.abs(accent.l - bg.l);
    if (hueDiff < THRESHOLDS.harmonyHueClose && lightDiff < THRESHOLDS.harmonyLightnessClose) {
      const accentHex = tokens["--color-accent"];
      const nudged = nudgeLightness(accentHex, (hex) => {
        const rgb = parseHex(hex);
        return rgb != null && Math.abs(rgbToHsl(rgb).l - bg.l) >= THRESHOLDS.harmonyLightnessClose;
      });
      out.push({
        id: "harmony:accent-bg",
        severity: "warn",
        rule: "Colour harmony",
        message: `Accent and background are close in both hue (${Math.round(hueDiff)} degrees apart) and lightness (${Math.round(lightDiff)} points apart). The accent will not stand out.`,
        target: "--color-accent",
        fix: nudged
          ? {
              label: `Set accent to ${nudged}`,
              apply: (s) => withTokens(s, { "--color-accent": nudged }),
            }
          : undefined,
      });
    }
  }

  const named = ["--color-ink", "--color-muted", "--color-accent"]
    .map((name) => ({ name, hsl: read(name) }))
    .filter(
      (item): item is { name: string; hsl: NonNullable<ReturnType<typeof read>> } =>
        item.hsl != null,
    );
  if (named.length === 3) {
    const sats = named.map((item) => item.hsl.s);
    const spread = Math.max(...sats) - Math.min(...sats);
    if (spread > THRESHOLDS.saturationSpreadMax) {
      const top = named.reduce((a, b) => (b.hsl.s > a.hsl.s ? b : a));
      // A little under the limit, so rounding to a hex colour cannot land back over it.
      const targetSat = Math.max(
        0,
        Math.floor(Math.min(...sats) + THRESHOLDS.saturationSpreadMax - 5),
      );
      out.push({
        id: "harmony:saturation",
        severity: "warn",
        rule: "Colour harmony",
        message: `Text and accent colours differ widely in saturation (${Math.round(spread)} points). The most vivid one, ${top.name.replace("--color-", "")}, will look out of place.`,
        target: top.name,
        fix: {
          label: `Lower ${top.name.replace("--color-", "")} saturation to ${targetSat}%`,
          apply: (s) => {
            const rgb = parseHex(s.theme.tokens[top.name] ?? "");
            if (!rgb) return {};
            const hsl = rgbToHsl(rgb);
            return withTokens(s, { [top.name]: toHex(hslToRgb({ ...hsl, s: targetSat })) });
          },
        },
      });
    }
  }
  return out;
}

/** Locked rules from docs/15 (A1, A6, A7, A8) and docs/12. */
function checkLocked(state: PlaygroundState): Violation[] {
  const out: Violation[] = [];
  const modules = state.layout.modules;

  // A6: no medals, stars, flames or meters on the interest or intent badge.
  const badIcon = (id: string) => FORBIDDEN_ICON_PATTERN.test(id) || FORBIDDEN_ICON_GLYPHS.test(id);
  for (const [slot, iconId] of Object.entries(state.icons.overrides)) {
    if (!BADGE_ICON_SLOTS.includes(slot) || iconId == null || !badIcon(iconId)) continue;
    out.push({
      id: `A6:icon:${slot}`,
      severity: "locked",
      rule: "A6 badges are words, not medals",
      message: `The ${slot} icon "${iconId}" reads as a medal, star, flame or meter. Badges stay words.`,
      target: `icon:${slot}`,
      fix: {
        label: "Remove this icon",
        apply: (s) => {
          const overrides = { ...s.icons.overrides } as Record<string, string | undefined>;
          delete overrides[slot];
          return { icons: { ...s.icons, overrides: overrides as typeof s.icons.overrides } };
        },
      },
    });
  }
  if (state.icons.setId !== "none" && badIcon(state.icons.setId)) {
    out.push({
      id: "A6:set",
      severity: "locked",
      rule: "A6 badges are words, not medals",
      message: `The icon set "${state.icons.setId}" is made of medals, stars, flames or meters, which would sit on the interest and intent badges.`,
      target: "icon set",
      fix: { label: "Use no icons", apply: (s) => ({ icons: { ...s.icons, setId: "none" } }) },
    });
  }

  // A7: the interest badge must not outrank the person.
  const indexOf = (id: string) => modules.findIndex((m) => m.id === id);
  const badge = modules.find((m) => m.id === "interestBadge");
  if (badge?.visible) {
    const photo = modules.find((m) => m.id === "photo");
    if (photo && !photo.visible) {
      out.push({
        id: "A7:photo-hidden",
        severity: "locked",
        rule: "A7 the badge does not outrank the person",
        message:
          "The photo is hidden while the interest badge is shown. The person must come first.",
        target: "photo",
        fix: {
          label: "Show the photo",
          apply: (s) =>
            withModules(
              s,
              s.layout.modules.map((m) => (m.id === "photo" ? { ...m, visible: true } : m)),
            ),
        },
      });
    }
    const badgeAt = indexOf("interestBadge");
    const photoShown = photo?.visible === true;
    const leading = modules.filter((m) => {
      if (!m.visible || (m.id !== "photo" && m.id !== "nameAge" && m.id !== "bio")) return false;
      // Name and age laid over a visible photo take the photo's place in the order.
      if (m.id === "nameAge" && m.placement !== "flow" && photoShown) return false;
      return true;
    });
    const above = leading.filter((m) => indexOf(m.id) > badgeAt);
    if (above.length > 0) {
      const names = above.map((m) => (m.id === "nameAge" ? "name" : m.id)).join(", ");
      out.push({
        id: "A7:order",
        severity: "locked",
        rule: "A7 the badge does not outrank the person",
        message: `The interest badge sits above the ${names}. Photo, name and bio come first.`,
        target: "interestBadge",
        fix: {
          label: "Move the badge below them",
          apply: (s) => {
            const list = [...s.layout.modules];
            const from = list.findIndex((m) => m.id === "interestBadge");
            if (from < 0) return {};
            const [item] = list.splice(from, 1);
            let after = -1;
            list.forEach((m, i) => {
              if (m.visible && (m.id === "photo" || m.id === "nameAge" || m.id === "bio"))
                after = i;
            });
            list.splice(after + 1, 0, item);
            return withModules(s, list);
          },
        },
      });
    }
  }

  // Copy overrides.
  for (const [key, text] of Object.entries(state.type.copy)) {
    if (typeof text !== "string") continue;
    const original = (COPY.standard as Record<string, string>)[key] ?? "";
    if (text === original) continue;
    const reset = {
      label: "Restore the original wording",
      apply: (s: PlaygroundState) => withoutCopy(s, key),
    };

    const locked = LOCKED_BADGE_WORDS[key];
    if (locked != null && text.trim() !== locked) {
      out.push({
        id: `A6:badge-word:${key}`,
        severity: "locked",
        rule: "Locked badge words",
        message: `The badge words are fixed: Interested, Highly interested, Strong interest. This one now reads "${text}".`,
        target: key,
        fix: reset,
      });
    }

    if (RECIPIENT_KEYS.includes(key)) {
      const plain = text.replace(/\{[^}]*\}/g, "");
      if (/[0-9%]/.test(plain) && !/[0-9%]/.test(original)) {
        out.push({
          id: `A1:digits:${key}`,
          severity: "locked",
          rule: "A1 and A8 no numbers for the recipient",
          message: `This text is shown to the recipient and now has a number or percentage: "${text}".`,
          target: key,
          fix: reset,
        });
      }
      if (/\btokens?\b/i.test(plain) && !/\btokens?\b/i.test(original)) {
        out.push({
          id: `A1:token:${key}`,
          severity: "locked",
          rule: "A1 no token cost for the recipient",
          message: `This text is shown to the recipient and now mentions tokens: "${text}".`,
          target: key,
          fix: reset,
        });
      }
    }

    const banned = BANNED_WORDS.filter((w) => w.pattern.test(text) && !w.pattern.test(original));
    if (banned.length > 0) {
      out.push({
        id: `copy:banned:${key}`,
        severity: "locked",
        rule: "Banned words (copy rules)",
        message: `Uses ${banned.map((w) => `"${w.label}"`).join(", ")}, which the copy rules ban.`,
        target: key,
        fix: reset,
      });
    }
    const timed = TIME_WORDS.filter((w) => w.pattern.test(text) && !w.pattern.test(original));
    if (timed.length > 0) {
      out.push({
        id: `A4:time:${key}`,
        severity: "locked",
        rule: "A4 and A5 no countdowns, timers, seen or read",
        message: `Uses ${timed.map((w) => `"${w.label}"`).join(", ")}. Nothing implies a reply is owed or that anything was seen or read.`,
        target: key,
        fix: reset,
      });
    }
  }
  return out;
}

const ORDER: Record<Severity, number> = { locked: 0, warn: 1, info: 2 };

/**
 * UX AGENT: pure checks over the whole state. Policy (decided): warn only. Locked rules from
 * docs/15 are shown as "locked" severity but never blocked; nothing is auto-applied. Each
 * finding may offer a one-click `fix`.
 */
export function checkState(state: PlaygroundState): Violation[] {
  const all = [
    ...checkLocked(state),
    ...checkContrast(state),
    ...checkSpacing(state),
    ...checkModules(state),
    ...checkType(state),
    ...checkHarmony(state),
  ];
  return all
    .map((item, index) => ({ item, index }))
    .sort((a, b) => ORDER[a.item.severity] - ORDER[b.item.severity] || a.index - b.index)
    .map(({ item }) => item);
}
