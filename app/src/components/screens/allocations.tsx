import { useT } from "./copy-hooks";
import { dayKey, lastSevenDays } from "./seven-days";

/**
 * Your own recent intent allocations (docs/12, docs/15 A10): 7 vertical bars, today rightmost
 * (outline only, never filled), previous 6 days left, oldest at the left edge. Private to the
 * signed-in person on their own You screen. No levels, names, totals or comparison.
 */
export function RecentAllocations({ tokens, max }: { tokens: number[]; max: number }) {
  const t = useT();
  // tokens arrives oldest-first, today last (today = rightmost); always exactly 7 bars.
  const display = lastSevenDays(tokens);

  const bars = 7;
  const svgW = 320;
  const svgH = 80;
  const labelH = 16;
  const barGap = 8;
  // ≥15 px safe inset so all bars + labels stay inside the SVG bounds at every mobile width (320–430 px).
  const inset = 15;
  const plotW = svgW - inset * 2;
  const barW = (plotW - barGap * (bars - 1)) / bars;

  const barX = (i: number) => inset + i * (barW + barGap);
  const barH = (v: number) => (v / max) * svgH;

  const fullSvgH = svgH + labelH + 4;

  return (
    <section className="grid gap-1" aria-labelledby="allocations-title">
      <h2 id="allocations-title" className="font-semibold">
        {t("allocationsTitle")}
      </h2>
      <svg
        viewBox={`0 0 ${svgW} ${fullSvgH}`}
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
                y={fullSvgH - 2}
                textAnchor="middle"
                fontSize="8.5"
                className="fill-muted"
              >
                {t(dayKey(i))}
              </text>
            </g>
          );
        })}
      </svg>
    </section>
  );
}
