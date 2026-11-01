/**
 * The locked INTENTS rules, written out here on purpose and NOT imported from src/. If the app's
 * constants were ever changed by mistake, tests that read them from the app would change with them
 * and still pass. Source of truth: CLAUDE.md "Fixed rules" and docs/07_GATE, 13, 14.
 */
export const COST = { standard: 1, high: 3, strong: 5 } as const;
export const BADGE = { standard: "Interested", high: "Highly interested", strong: "Strong interest" } as const;
export const BOOST = { standard: 0, high: 5, strong: 7 } as const;
export const DAILY_TOKENS = 10;
export const DAILY_SPEND_CAP = 10;
export const EXPIRY_DAYS = 7;
export const INTENT_ORDER = ["relationship", "dating", "drinks", "not_sure", "explore", "nsa"] as const;
export type LevelName = keyof typeof COST;
