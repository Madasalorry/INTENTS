import { TOKEN_DEFS } from "./tokens";
import type { PlaygroundState } from "./types";

/** The tokens as a `:root` block, ready to paste into a stylesheet. */
export function exportRootCss(state: PlaygroundState): string {
  const lines = TOKEN_DEFS.map((def) => `  ${def.name}: ${state.theme.tokens[def.name] ?? def.default};`);
  return `:root {\n${lines.join("\n")}\n}\n`;
}

/** The colour and font tokens as a Tailwind v4 `@theme` block (matches src/styles.css). */
export function exportThemeCss(state: PlaygroundState): string {
  const keep = TOKEN_DEFS.filter((def) => def.group === "colour" || def.kind === "font");
  const lines = keep.map((def) => `  ${def.name}: ${state.theme.tokens[def.name] ?? def.default};`);
  return `@theme {\n${lines.join("\n")}\n}\n`;
}

/** The full state as JSON, for saving or sharing a design. */
export function exportJson(state: PlaygroundState): string {
  return JSON.stringify(state, null, 2);
}
