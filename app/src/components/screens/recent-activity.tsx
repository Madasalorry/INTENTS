import { useId } from "react";
import { useT } from "./copy-hooks";
import { dayKey, lastSevenDays } from "./seven-days";

export function RecentActivity({ activities }: { activities: number[] }) {
  const t = useT();
  const gradientId = useId().replace(/:/g, "");
  const bars = 7;
  const svgW = 280;
  const svgH = 100;
  const labelH = 18;
  const barGap = 6;
  const barW = (svgW - barGap * (bars - 1)) / bars;
  const max = 10;

  const display = lastSevenDays(activities);
  const totalSvgH = svgH + labelH + 4;

  return (
    <section className="grid gap-1 px-[15px]" aria-labelledby="activity-title">
      <h2 id="activity-title" className="text-sm font-semibold">
        {t("activityTitle")}
      </h2>
      <svg
        viewBox={`0 0 ${svgW} ${totalSvgH}`}
        className="w-full"
        role="img"
        aria-label={t("activitySummary", { values: display.join(", ") })}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.6" />
            <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0.2" />
          </linearGradient>
        </defs>
        {display.map((v, i) => {
          const x = i * (barW + barGap);
          const isToday = i === bars - 1;
          const h = Math.max(0, (v / max) * svgH);
          return (
            <g key={i}>
              {isToday ? (
                <rect x={x} y={0} width={barW} height={svgH} rx={barW / 4}
                  fill="none" stroke="var(--color-accent)" strokeWidth="1.5" opacity={0.4} />
              ) : (
                h > 0 && (
                  <rect x={x} y={svgH - h} width={barW} height={h}
                    rx={Math.min(barW / 4, h / 2)}
                    fill={`url(#${gradientId})`} stroke="var(--color-accent)" strokeWidth="0.6" />
                )
              )}
              <text x={x + barW / 2} y={totalSvgH - 2} textAnchor="middle"
                fontSize="10" className="fill-muted">
                {t(dayKey(i))}
              </text>
            </g>
          );
        })}
      </svg>
    </section>
  );
}
