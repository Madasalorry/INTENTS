import { useId } from "react";
import { useT } from "./copy-hooks";

/**
 * Your own recent intent allocations (docs/12, docs/15 A10): a plain line of tokens per UTC day for
 * the last 7 days, oldest first, today last, on a 0 to daily-limit scale. Private to the signed-in
 * person on their own You screen. No levels, names, totals, targets or comparison, and not a meter.
 * The gradient fill and the glow on today's point are rendering only: no second line, no new data.
 */
export function RecentAllocations({ tokens, max }: { tokens: number[]; max: number }) {
  const t = useT();
  const gradientId = useId().replace(/:/g, "");
  const w = 320;
  const h = 96;
  const left = 22;
  const last = Math.max(tokens.length - 1, 1);
  const x = (i: number) => left + (i * (w - left - 8)) / last;
  const y = (v: number) => 6 + ((max - v) * (h - 6)) / max;
  const line = tokens.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const fill = `${line} ${x(tokens.length - 1).toFixed(1)},${h} ${left},${h}`;
  const lastX = x(tokens.length - 1);
  const lastY = y(tokens[tokens.length - 1] ?? 0);
  const label = (i: number) =>
    i === tokens.length - 1
      ? t("allocationsToday")
      : t("allocationsDaysAgo", { n: tokens.length - 1 - i });
  const ticks = [0, Math.round(max / 2), max];
  return (
    <section className="grid gap-1" aria-labelledby="allocations-title">
      <h2 id="allocations-title" className="font-semibold">
        {t("allocationsTitle")}
      </h2>
      <p className="type-xs text-muted">{t("allocationsNote")}</p>
      <svg
        viewBox={`0 0 ${w} ${h + 18}`}
        className="w-full text-accent"
        role="img"
        aria-label={t("allocationsSummary", { values: tokens.join(", ") })}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity=".35" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={left}
              x2={w - 8}
              y1={y(tick)}
              y2={y(tick)}
              className="stroke-line"
              strokeWidth=".6"
            />
            <text x={left - 4} y={y(tick) + 3} textAnchor="end" fontSize="8" className="fill-muted">
              {tick}
            </text>
          </g>
        ))}
        <polygon points={fill} fill={`url(#${gradientId})`} />
        <polyline points={line} fill="none" stroke="currentColor" strokeWidth="1.8" />
        <circle cx={lastX} cy={lastY} r="5" fill="currentColor" opacity=".25" aria-hidden="true" />
        {tokens.map((v, i) => (
          <circle key={label(i)} cx={x(i)} cy={y(v)} r="2.6" fill="currentColor" />
        ))}
        {tokens.map((_, i) => (
          <text
            key={label(i)}
            x={x(i)}
            y={h + 13}
            textAnchor={i === tokens.length - 1 ? "end" : "middle"}
            fontSize="8.5"
            className="fill-muted"
          >
            {label(i)}
          </text>
        ))}
      </svg>
    </section>
  );
}
