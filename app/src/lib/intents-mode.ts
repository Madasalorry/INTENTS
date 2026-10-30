/** Casual mode: an opt-in wording layer for "Short-term or FWB" users (migration 0015). */

import { LEVEL_BADGE, type InterestLevel } from "./intents-allocate.ts";

type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

export type CopyMode = "standard" | "casual";
export type CasualStyle = "fun" | "fwb" | "consistent" | "exploring" | "chat_first" | "dtf";

/** The only intent that may use casual mode. */
export const CASUAL_INTENT = "nsa";
// "dtf" is for testing only: pinned for review before deployment (CLAUDE.md).
export const CASUAL_STYLES: readonly CasualStyle[] = ["fun", "fwb", "consistent", "exploring", "chat_first", "dtf"];
export const CASUAL_STYLE_LABEL: Record<CasualStyle, string> = {
  fun: "Short-term fun",
  fwb: "Friends with benefits",
  consistent: "Consistent",
  exploring: "Exploring",
  chat_first: "Chat first",
  dtf: "DTF",
};

/** Casual badge words. Still words, never numbers (docs/15_NO_BID_DESIGN_RULES.md A6). */
export const CASUAL_BADGE: Record<InterestLevel, string> = {
  standard: "Curious",
  high: "Keen",
  strong: "Very keen",
};

export function asCopyMode(value: unknown): CopyMode {
  return value === "casual" ? "casual" : "standard";
}

/** The badge word a viewer sees: their own mode decides, never the sender's. */
export function badgeWord(level: InterestLevel, viewerMode: CopyMode): string {
  return viewerMode === "casual" ? CASUAL_BADGE[level] : LEVEL_BADGE[level];
}

/** A casual style is shown only when both viewer and person are in casual mode. */
export function visibleCasualStyle(viewerMode: CopyMode, personMode: unknown, personStyle: unknown): string | null {
  if (viewerMode !== "casual" || personMode !== "casual") return null;
  return CASUAL_STYLES.includes(personStyle as CasualStyle) ? CASUAL_STYLE_LABEL[personStyle as CasualStyle] : null;
}

export async function viewerCopyMode(query: Query, userId: string): Promise<CopyMode> {
  const rows = await query(`select copy_mode from profiles where user_id = $1`, [userId]);
  return asCopyMode(rows[0]?.copy_mode);
}

export type SetModeResult =
  | { ok: true; copy_mode: CopyMode; casual_style: CasualStyle | null }
  | { ok: false; code: 400 | 404 | 409; error: string };

/** Switch a user's mode. Casual needs intent 'nsa' and a valid style; standard clears the style. */
export async function setCopyMode(query: Query, userId: string, mode: unknown, style: unknown): Promise<SetModeResult> {
  if (mode !== "standard" && mode !== "casual") return { ok: false, code: 400, error: "unknown_mode" };
  const casualStyle = mode === "casual" ? style : null;
  if (mode === "casual" && !CASUAL_STYLES.includes(casualStyle as CasualStyle)) {
    return { ok: false, code: 400, error: "unknown_style" };
  }
  const rows = await query(
    `update profiles set copy_mode = $2, casual_style = $3, updated_at = now()
     where user_id = $1 and ($2 = 'standard' or intent = $4)
     returning copy_mode, casual_style`,
    [userId, mode, casualStyle, CASUAL_INTENT],
  );
  if (!rows[0]) {
    const exists = await query(`select 1 from profiles where user_id = $1`, [userId]);
    return exists.length
      ? { ok: false, code: 409, error: "casual_needs_short_term" }
      : { ok: false, code: 404, error: "incomplete" };
  }
  return { ok: true, copy_mode: mode, casual_style: (casualStyle as CasualStyle | null) ?? null };
}
