/**
 * The design the live app uses (the owner's design of 2026-10-31, saved as
 * docs/playground/designs/midnight-2026-10-31.json). The colours and other tokens are the
 * defaults in playground/tokens.ts and the `:root` / `@theme` blocks in styles.css; the module
 * order is DEFAULT_MODULES in components/screens/modules.ts. Icons are applied by the live route.
 * scripts/live-design.test.mjs keeps these in step. No imports, so tests can load it directly.
 */
export const LIVE_PALETTE_ID = "midnight";

export const LIVE_ICONS = {
  setId: "lucide",
  overrides: {
    bullet: "chevron",
    interest: "circle-dot",
    "tab.discover": "search",
    "tab.you": "user-round",
    "tab.chat": "messages-square",
    intent: "tag",
    safety: "ban",
    like: "plus",
  },
  size: 0.9,
  strokeWidth: 3,
} as const;
