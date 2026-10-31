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

/**
 * UX AGENT: pure checks over the whole state. Policy (decided): warn only. Locked rules from
 * docs/15 are shown as "locked" severity but never blocked; nothing is auto-applied. Each
 * finding may offer a one-click `fix`.
 */
export function checkState(_state: PlaygroundState): Violation[] {
  return [];
}
