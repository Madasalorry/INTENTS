import type { CopyKey } from "@/lib/copy";
import type { DayAllocation } from "@/lib/intents-recent-allocations";
import { T } from "./copy-context";
import { S } from "./style";
import { useT } from "./copy-hooks";

/** Sunday first, to match Date.getUTCDay(). */
const DAY_KEY: CopyKey[] = ["daySun", "dayMon", "dayTue", "dayWed", "dayThu", "dayFri", "daySat"];
const MAX = 10;

/**
 * "Recent intent allocations" (docs/15 A10; owner decision 2026-11-09): a plain line of your own
 * tokens per UTC day for the last 7 days, 0 to the daily limit. Only on your own You screen. No levels,
 * names, totals, targets or comparison, never "Spent", not a meter, and no suggestion to allocate more.
 */
export function RecentAllocations({ days }: { days: DayAllocation[] }) {
  const t = useT();
  if (days.length < 2) return null;
  const w = 320;
  const h = 96;
  const left = 22;
  const x = (i: number) => left + (i * (w - left - 8)) / (days.length - 1);
  const y = (v: number) => 6 + ((MAX - Math.min(MAX, Math.max(0, v))) * (h - 6)) / MAX;
  const line = days.map((d, i) => `${x(i).toFixed(1)},${y(d.tokens).toFixed(1)}`).join(" ");
  const label = (date: string) => t(DAY_KEY[new Date(`${date}T00:00:00Z`).getUTCDay()]);

  return (
    <section className={`${S.card} px-4 pb-2 pt-3`} data-testid="recent-allocations">
      <h3 className="font-semibold">
        <T k="recentAllocTitle" />
      </h3>
      <p className="type-xs text-muted">
        <T k="recentAllocSub" />
      </p>
      <svg
        viewBox={`0 0 ${w} ${h + 18}`}
        className="mt-1 w-full"
        role="img"
        aria-label={t("recentAllocAria", { values: days.map((d) => d.tokens).join(", ") })}
      >
        {[0, 5, 10].map((tick) => (
          <g key={tick}>
            <line
              x1={left}
              x2={w - 8}
              y1={y(tick)}
              y2={y(tick)}
              stroke="var(--color-line)"
              strokeWidth=".6"
            />
            <text
              x={left - 4}
              y={y(tick) + 3}
              textAnchor="end"
              fontSize="8"
              fill="var(--color-muted)"
            >
              {tick}
            </text>
          </g>
        ))}
        <polygon
          points={`${line} ${x(days.length - 1)},${h} ${left},${h}`}
          fill="var(--color-accent)"
          opacity=".14"
        />
        <polyline points={line} fill="none" stroke="var(--color-accent)" strokeWidth="1.8" />
        {days.map((d, i) => (
          <circle key={d.date} cx={x(i)} cy={y(d.tokens)} r="2.6" fill="var(--color-accent)" />
        ))}
        {days.map((d, i) => (
          <text
            key={`l-${d.date}`}
            x={x(i)}
            y={h + 13}
            textAnchor={i === days.length - 1 ? "end" : "middle"}
            fontSize="8.5"
            fill="var(--color-muted)"
          >
            {label(d.date)}
          </text>
        ))}
      </svg>
    </section>
  );
}
