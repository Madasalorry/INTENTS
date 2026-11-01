/** Weekly readout from the event log. Observe only. Does not change token or match rules. */

import { splitSynthetic } from "./intents-events.ts";

type Level = "standard" | "high" | "strong";
const LEVELS: Level[] = ["standard", "high", "strong"];

export type LoggedEvent = {
  name: string;
  user_id?: string | null;
  props?: Record<string, unknown> | null;
};

function rate(numerator: number, denominator: number) {
  if (!denominator) return 0;
  return Number((numerator / denominator).toFixed(4));
}

function field(row: LoggedEvent, key: string) {
  const props = row.props ?? {};
  return props[key];
}

function isLevel(value: unknown): value is Level {
  return value === "standard" || value === "high" || value === "strong";
}

export function oodaFromEvents(all: LoggedEvent[]) {
  // Test data (the seeded sample-sam interest and sample-* / demo-* accounts) is left out.
  const source = splitSynthetic(all).real;
  const named = (name: string) => source.filter((row) => row.name === name);
  const sent = named("interest_sent");
  const levelOf = new Map<string, Level>();
  const levelCounts = { standard: 0, high: 0, strong: 0 };
  for (const row of sent) {
    const level = field(row, "level");
    const id = String(field(row, "interest_id") ?? "");
    if (!isLevel(level)) continue;
    levelCounts[level] += 1;
    if (id) levelOf.set(id, level);
  }

  const reciprocatedLevel = (row: LoggedEvent) => {
    const original = levelOf.get(String(field(row, "original_interest_id") ?? ""));
    const direct = field(row, "level");
    return original ?? (isLevel(direct) ? direct : null);
  };

  const rateByLevel = (rows: LoggedEvent[], levelFor: (row: LoggedEvent) => Level | null) =>
    Object.fromEntries(
      LEVELS.map((level) => [level, rate(rows.filter((row) => levelFor(row) === level).length, levelCounts[level])]),
    ) as Record<Level, number>;

  const ownLevel = (row: LoggedEvent) => {
    const level = field(row, "level");
    return isLevel(level) ? level : null;
  };

  const spent = named("tokens_spent");
  const senders = new Set(sent.map((row) => String(field(row, "user_id") ?? "")));
  senders.delete("");
  const totalSpent = spent.reduce((sum, row) => sum + Number(field(row, "cost") ?? 0), 0);
  const capUsers = new Set(
    named("daily_spend_limit_reached").map((row) => String(field(row, "user_id") ?? "")).filter(Boolean),
  );
  const matches = named("match_created");
  const messages = named("message_sent");
  const matchesWithMessage = new Set(messages.map((row) => String(field(row, "match_id") ?? "")).filter(Boolean));
  const reciprocation = rateByLevel(named("interest_reciprocated"), reciprocatedLevel);
  const safety = rateByLevel(named("interest_blocked").concat(named("interest_reported")), ownLevel);
  const sentLevels = LEVELS.filter((level) => levelCounts[level] > 0);

  return {
    observe: {
      level_distribution: levelCounts,
      level_share: Object.fromEntries(LEVELS.map((level) => [level, rate(levelCounts[level], sent.length)])),
      avg_tokens_per_sender: rate(totalSpent, senders.size),
      daily_cap_hits: named("daily_spend_limit_reached").length,
      daily_cap_sender_rate: rate(capUsers.size, senders.size),
      refund_rate: rate(named("tokens_refunded").length, sent.length),
      open_rate_by_level: rateByLevel(named("interest_opened"), ownLevel),
      reciprocation_rate_by_level: reciprocation,
      dismiss_rate_by_level: rateByLevel(named("interest_dismissed"), ownLevel),
      safety_rate_by_level: safety,
      match_count: matches.length,
      message_match_rate: rate(matchesWithMessage.size, matches.length),
      expiry_volume: named("interest_expired").length,
    },
    orient: {
      levels_differentiated: new Set(sentLevels.map((level) => reciprocation[level])).size > 1,
      strong_safety_higher:
        levelCounts.strong > 0 && safety.strong > Math.max(safety.standard, safety.high),
      only_standard: sent.length > 0 && levelCounts.standard === sent.length,
      strong_used: levelCounts.strong > 0,
    },
  };
}
