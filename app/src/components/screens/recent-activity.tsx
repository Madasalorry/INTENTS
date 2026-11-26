import { useId } from "react";
import { useT } from "./copy-hooks";

/**
 * Recent activity for a viewed profile in Discover: a bar chart of activity level per UTC day
 * for the last 7 days, oldest first, today last, on a 0 to 10 scale. No numbers shown.
 * Today's bar is unfilled (outline only); previous days are filled by activity level.
 */
export function RecentActivity({ activities }: { activities: number[] }) {
  const t = useT();
  const gradientId = useId().replace(/:/g, "");
  const w = 280;
  const h = 120;
  const barWidth = 24;
  const gap = 8;
  const max = 10;

  // Calculate bar positions for 7 bars
  const barSpacing = barWidth + gap;
  const totalWidth = barSpacing * 7 - gap;
  const startX = (w - totalWidth) / 2;

  const getDayLabel = (i: number) => {
    const days = ["Thu", "Fri", "Sat", "Sun", "Mon", "Tue", "Wed"];
    return days[i];
  };

  const y = (v: number) => h - (v / max) * (h - 12);

  return (
    <section className="grid gap-2" aria-labelledby="activity-title">
      <h2 id="activity-title" className="text-sm font-semibold">
        {t("activityTitle")}
      </h2>
      <svg
        viewBox={`0 0 ${w} ${h + 24}`}
        className="w-full"
        role="img"
        aria-label={t("activitySummary", { values: activities.join(", ") })}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.6" />
            <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0.2" />
          </linearGradient>
        </defs>

        {/* Bars */}
        {activities.map((v, i) => {
          const x = startX + i * barSpacing;
          const barHeight = (v / max) * (h - 12);
          const isToday = i === activities.length - 1;

          return (
            <g key={i}>
              {isToday ? (
                // Today: outline only
                <rect
                  x={x}
                  y={y(v)}
                  width={barWidth}
                  height={barHeight}
                  fill="none"
                  stroke="var(--color-accent)"
                  strokeWidth="1.2"
                />
              ) : (
                // Previous days: filled
                <rect
                  x={x}
                  y={y(v)}
                  width={barWidth}
                  height={barHeight}
                  fill={`url(#${gradientId})`}
                  stroke="var(--color-accent)"
                  strokeWidth="0.6"
                />
              )}
            </g>
          );
        })}

        {/* Day labels */}
        {activities.map((_, i) => {
          const x = startX + i * barSpacing + barWidth / 2;
          return (
            <text
              key={`label-${i}`}
              x={x}
              y={h + 16}
              textAnchor="middle"
              fontSize="12"
              className="fill-muted"
            >
              {getDayLabel(i)}
            </text>
          );
        })}
      </svg>
    </section>
  );
}
