import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useState } from "react";
import type { CopyKey } from "@/lib/copy";
import type { RingParts } from "@/lib/intents-score";
import { centredSpan } from "@/lib/ring-span";
import { useT } from "./copy-hooks";

/**
 * The live Discover ring (owner decision 2026-11-10; docs/15 A8 revision, docs/16 approval for
 * `motion` on Discover only). The person's photo sits inside four segments, one per part of the
 * score (docs/14): Distance, Age, Intent, Active. Each segment fills its quarter of the ring by its
 * share (tenths), so it is indicative. No number is ever shown: not on the ring, not in the labels,
 * not in the screen-reader text. Colours run from a soft blue into the accent token, with a soft glow; speed follows `--motion-duration`
 * (0 turns it off) and the draw is skipped under reduced motion.
 */
const PARTS: { id: keyof RingParts; label: CopyKey }[] = [
  { id: "distance", label: "ringDistance" },
  { id: "age", label: "ringAge" },
  { id: "intent", label: "ringIntent" },
  { id: "active", label: "ringActive" },
];
/** Segment colours run from a soft sky blue into the accent (the mockup look); only the blue is fixed. */
const MIX = ["0%", "35%", "70%", "100%"];
const segmentColor = (i: number) => `color-mix(in oklab, var(--color-accent) ${MIX[i]}, #7dd3fc)`;
const C = 130;
const R = 88;
const SLOT = 90;
const GAP = 8;

function polar(r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return [C + r * Math.sin(rad), C - r * Math.cos(rad)] as const;
}
function arc(r: number, from: number, to: number, sweep: 0 | 1 = 1) {
  const [x0, y0] = polar(r, from);
  const [x1, y1] = polar(r, to);
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${Math.abs(to - from) > 180 ? 1 : 0} ${sweep} ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
/** Where each label runs: along the top, down the right, under the bottom, up the left. */
const LABEL_PATHS = [
  arc(108, -45, 45, 1),
  arc(116, 135, 45, 0),
  arc(117, 225, 135, 0),
  arc(116, 315, 225, 0),
];

/** The `--motion-duration` token in seconds (the shared Motion setting, docs/16 section 3). */
function useMotionSeconds(): number {
  const [seconds, setSeconds] = useState(0.15);
  useEffect(() => {
    const raw = getComputedStyle(document.documentElement).getPropertyValue("--motion-duration");
    const value = Number.parseFloat(raw);
    if (Number.isFinite(value)) setSeconds(value);
  }, []);
  return seconds;
}

export function DiscoverRing({
  name,
  photo,
  parts,
}: {
  name: string;
  photo: string | null;
  parts: RingParts;
}) {
  const t = useT();
  const id = useId().replace(/:/g, "");
  const reduce = useReducedMotion();
  const seconds = useMotionSeconds();
  // The ring draws in over a few steps of the shared duration; 0 or reduced motion means no animation.
  const draw =
    reduce || seconds <= 0 ? { duration: 0 } : { duration: seconds * 4, ease: "easeOut" as const };
  return (
    <div
      className="relative mx-auto aspect-square w-full max-w-[15rem]"
      data-testid="discover-ring"
    >
      <svg
        viewBox="0 0 260 260"
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label={t("ringAria", { name })}
        style={{
          filter: "drop-shadow(0 0 6px color-mix(in oklab, var(--color-accent) 55%, transparent))",
        }}
      >
        <circle
          cx={C}
          cy={C}
          r={R}
          fill="none"
          stroke="var(--color-line)"
          strokeWidth="14"
          opacity=".45"
        />
        {PARTS.map((part, i) => {
          // Centred on its slot (top, right, bottom, left), so a longer or shorter pill never moves its middle.
          const { from, to } = centredSpan(i * SLOT, (SLOT - GAP) * Math.max(0.02, parts[part.id]));
          return (
            <motion.path
              key={part.id}
              d={arc(R, from, to)}
              fill="none"
              stroke={segmentColor(i)}
              strokeWidth="14"
              strokeLinecap="round"
              initial={reduce ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ ...draw, delay: reduce ? 0 : i * seconds }}
            />
          );
        })}
        {PARTS.map((part, i) => (
          <g key={`l-${part.id}`}>
            <path id={`${id}-${part.id}`} d={LABEL_PATHS[i]} fill="none" />
            <text fontSize="12" letterSpacing=".5" fill="var(--color-muted)">
              <textPath href={`#${id}-${part.id}`} startOffset="50%" textAnchor="middle">
                {t(part.label)}
              </textPath>
            </text>
          </g>
        ))}
      </svg>
      {photo && (
        <img
          src={photo}
          alt=""
          className="absolute inset-[22%] size-[56%] rounded-full border-[3px] border-bg object-cover"
        />
      )}
    </div>
  );
}
