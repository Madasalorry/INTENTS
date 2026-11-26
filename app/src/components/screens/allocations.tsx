import { useId } from "react";
import { useT } from "./copy-hooks";

/**
 * Your own recent intent allocations (docs/12, docs/15 A10): 7 vertical bars, today rightmost
 * (outline only, never filled), previous 6 days left, oldest at the left edge. Private to the
 * signed-in person on their own You screen. No levels, names, totals or comparison.
 */
export function RecentAllocations({ tokens, max }: { tokens: number[]; max: number }) {
  const t = useT();
  const maskId = useId().replace(/:/g, "");

  // tokens arrives oldest-first, today last — display order unchanged (today = rightmost).
  const display = tokens;

  const bars = 7;
  const svgW = 320;
  const svgH = 80;
  const labelH = 16;
  const barGap = 8;
  const totalW = svgW;
  const barW = (totalW - barGap * (bars - 1)) / bars;

  const barX = (i: number) => i * (barW + barGap);
  const barH = (v: number) => (v / max) * svgH;

  // Day-of-week labels: i=0 is oldest (6 days ago), i=6 is today
  const now = new Date();
  const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const dayLabel = (i: number) => {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() - (bars - 1 - i));
    return DOW[d.getUTCDay()];
  };

  const totalSvgH = svgH + labelH + 4;

  return (
    <section className="grid gap-1" aria-labelledby="allocations-title">
      <h2 id="allocations-title" className="font-semibold">
        {t("allocationsTitle")}
      </h2>
      <svg
        viewBox={`0 0 ${svgW} ${totalSvgH}`}
        className="w-full text-accent"
        role="img"
        aria-label={t("allocationsSummary", { values: display.join(", ") })}
      >
        {display.map((v, i) => {
          const x = barX(i);
          const h = barH(v);
          const y = svgH - h;
          const isToday = i === bars - 1;
          return (
            <g key={i}>
              {isToday ? (
                // Today: outline only, no fill
                <rect
                  x={x}
                  y={0}
                  width={barW}
                  height={svgH}
                  rx={barW / 4}
                  fill="none"
                  className="stroke-accent"
                  strokeWidth="1.5"
                  strokeDasharray="none"
                  opacity={0.35}
                />
              ) : (
                // Previous days: solid fill from baseline
                h > 0 && (
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={h}
                    rx={Math.min(barW / 4, h / 2)}
                    className="fill-accent"
                  />
                )
              )}
              <text
                x={x + barW / 2}
                y={totalSvgH - 2}
                textAnchor="middle"
                fontSize="8.5"
                className="fill-muted"
              >
                {dayLabel(i)}
              </text>
            </g>
          );
        })}
      </svg>
    </section>
  );
}
