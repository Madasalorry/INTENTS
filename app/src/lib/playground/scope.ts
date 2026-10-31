import type { CSSProperties } from "react";
import { DEFAULT_TOKENS } from "./tokens";
import type { PlaygroundState } from "./types";

/**
 * The inline style for the preview scope. The tokens are CSS custom properties, so every
 * screen inside reads them (Tailwind's `bg-surface`, `text-muted` and the screens' `var(--…)`
 * classes all resolve here). The scope, not `:root`, carries them so the playground's own
 * controls stay readable whatever colours are being tried.
 */
export function scopeStyle(state: PlaygroundState): CSSProperties {
  // Tokens missing from an older save fall back to the defaults, so the screens never see a gap.
  const tokens = { ...DEFAULT_TOKENS, ...state.theme.tokens };
  const style: Record<string, string | number> = { ...tokens };
  style.backgroundColor = tokens["--color-bg"];
  style.color = tokens["--color-ink"];
  style.fontFamily = tokens["--font-sans"];
  style.fontSize = tokens["--font-size-base"];
  style.lineHeight = tokens["--line-height"];
  style.fontWeight = tokens["--font-weight-base"];
  return style as CSSProperties;
}

/** The style for the background image layer behind the screen, or null when there is none. */
export function backgroundLayerStyle(state: PlaygroundState): CSSProperties | null {
  const { background } = state.theme;
  if (!background.image) return null;
  return {
    backgroundImage: `url("${background.image}")`,
    backgroundSize: background.size,
    backgroundPosition: background.position,
    backgroundRepeat: "no-repeat",
    opacity: background.opacity,
  };
}
