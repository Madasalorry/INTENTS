/**
 * Named palettes for the playground. Self-contained on purpose (no imports), so node's test
 * runner can load it. The keys are the seven colour tokens from tokens.ts.
 *
 * Each palette passes the text rules checked in scripts/playground-theme.test.mjs: ink and
 * muted on both bg and surface at 4.5:1 or more, accent-ink on accent at 4.5:1 or more, and
 * accent against bg at 3:1 or more. "warm-paper" is the original palette and stays first; "midnight" is the live one (live-design.ts).
 */
export type Palette = {
  id: string;
  name: string;
  /** Values for the seven colour tokens. */
  colors: Record<string, string>;
};

function colors(
  bg: string,
  surface: string,
  ink: string,
  muted: string,
  accent: string,
  accentInk: string,
  line: string,
): Record<string, string> {
  return {
    "--color-bg": bg,
    "--color-surface": surface,
    "--color-ink": ink,
    "--color-muted": muted,
    "--color-accent": accent,
    "--color-accent-ink": accentInk,
    "--color-line": line,
  };
}

export const PALETTES: Palette[] = [
  {
    id: "warm-paper",
    name: "Warm paper (original)",
    colors: colors("#f4efe6", "#fffdf8", "#1c1915", "#6b645b", "#b4532a", "#fff8f3", "#e4dcd0"),
  },
  {
    id: "dusk",
    name: "Dusk",
    colors: colors("#edf0f8", "#fafbfe", "#1a2033", "#505a76", "#4650b4", "#ffffff", "#d5dbec"),
  },
  {
    id: "sage",
    name: "Sage",
    colors: colors("#edf2e8", "#fafcf7", "#17231a", "#4f5f54", "#38683f", "#f5fbf3", "#d3dfcc"),
  },
  {
    id: "rose",
    name: "Rose",
    colors: colors("#f9eef0", "#fffafb", "#2b1a20", "#6a5058", "#b0345a", "#fff6f8", "#ebd3d9"),
  },
  {
    id: "midnight",
    name: "Midnight (live)",
    colors: colors("#12141c", "#1c202c", "#eceef6", "#a6adc2", "#99a9f5", "#0f1220", "#313849"),
  },
  {
    id: "high-contrast",
    name: "High contrast",
    colors: colors("#ffffff", "#ffffff", "#000000", "#2e2e2e", "#0b3a8c", "#ffffff", "#595959"),
  },
];
