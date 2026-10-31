import { DEFAULT_TOKENS, TOKEN_BY_NAME, TOKEN_DEFS, type TokenDef } from "./tokens";
import { playgroundSchema, type PlaygroundState } from "./types";

const GROUP_TITLE: Record<TokenDef["group"], string> = {
  colour: "Colours",
  type: "Type",
  space: "Spacing",
  radius: "Radius",
  size: "Sizes",
};

function valueOf(state: PlaygroundState, def: TokenDef): string {
  return state.theme.tokens[def.name] ?? def.default;
}

/** The tokens as a `:root` block (every token, grouped), ready to paste into a stylesheet. */
export function exportRootCss(state: PlaygroundState): string {
  const groups = Object.keys(GROUP_TITLE) as TokenDef["group"][];
  const blocks = groups
    .map((group) => {
      const defs = TOKEN_DEFS.filter((def) => def.group === group);
      if (!defs.length) return "";
      const lines = defs.map((def) => `  ${def.name}: ${valueOf(state, def)};`);
      return `  /* ${GROUP_TITLE[group]} */\n${lines.join("\n")}`;
    })
    .filter(Boolean);
  return `:root {\n${blocks.join("\n\n")}\n}\n`;
}

/** The colour and font tokens as a Tailwind v4 `@theme` block (same names as src/styles.css). */
export function exportThemeCss(state: PlaygroundState): string {
  const keep = TOKEN_DEFS.filter((def) => def.group === "colour" || def.kind === "font");
  const lines = keep.map((def) => `  ${def.name}: ${valueOf(state, def)};`);
  return `@theme {\n${lines.join("\n")}\n}\n`;
}

/** The full state as JSON, for saving or sharing a design. */
export function exportJson(state: PlaygroundState): string {
  return JSON.stringify(state, null, 2);
}

export type ExportFile = {
  id: "root" | "theme" | "json";
  label: string;
  filename: string;
  mime: string;
  text: string;
};

/** Every export in one list: the three formats with their labels and download file names. */
export function exportAll(state: PlaygroundState): ExportFile[] {
  return [
    {
      id: "root",
      label: ":root CSS",
      filename: "intents-tokens.css",
      mime: "text/css",
      text: exportRootCss(state),
    },
    {
      id: "theme",
      label: "@theme",
      filename: "intents-theme.css",
      mime: "text/css",
      text: exportThemeCss(state),
    },
    {
      id: "json",
      label: "JSON",
      filename: "intents-playground.json",
      mime: "application/json",
      text: exportJson(state),
    },
  ];
}

export type ImportResult =
  { ok: true; state: PlaygroundState; notes: string[] } | { ok: false; message: string };

/** A value that is safe to put in an inline custom property. */
function safeValue(value: string): boolean {
  return value.length <= 300 && !/[{};<>\\]|url\(|expression\(|@import/i.test(value);
}

/**
 * Check pasted or uploaded JSON before it reaches the store. Returns the state to import (with
 * missing tokens filled from the defaults and unknown or unsafe ones dropped) or a plain
 * message saying what is wrong.
 */
export function parseImport(text: string): ImportResult {
  const trimmed = text.trim();
  if (!trimmed)
    return { ok: false, message: "Nothing to import yet. Paste a design or choose a file." };
  let raw: unknown;
  try {
    raw = JSON.parse(trimmed);
  } catch (error) {
    const detail = error instanceof Error ? ` (${error.message})` : "";
    return { ok: false, message: `That is not valid JSON${detail}.` };
  }
  const parsed = playgroundSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.slice(0, 3).map((issue) => {
      const where = issue.path.length ? issue.path.join(".") : "design";
      return `${where}: ${issue.message}`;
    });
    return {
      ok: false,
      message: `That JSON is not an INTENTS playground design. ${issues.join("; ")}.`,
    };
  }
  const state = parsed.data;
  const notes: string[] = [];
  const tokens: Record<string, string> = { ...DEFAULT_TOKENS };
  let dropped = 0;
  for (const [name, value] of Object.entries(state.theme.tokens)) {
    if (TOKEN_BY_NAME[name] && safeValue(value)) tokens[name] = value;
    else dropped += 1;
  }
  if (dropped)
    notes.push(
      `${dropped} unknown or unsafe token value${dropped === 1 ? " was" : "s were"} ignored.`,
    );
  const image = state.theme.background.image;
  let background = state.theme.background;
  if (image && (/["\\\n\r]/.test(image) || !/^(data:image\/|https?:\/\/|blob:)/i.test(image))) {
    background = { ...background, image: null };
    notes.push("The background image was ignored because its address looked unsafe.");
  }
  return { ok: true, state: { ...state, theme: { ...state.theme, tokens, background } }, notes };
}
