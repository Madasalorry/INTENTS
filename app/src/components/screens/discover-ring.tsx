import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useState } from "react";
import type { RingParts } from "@/lib/intents-score";
import {
  RING_CX,
  RING_LABEL_PATHS,
  RING_PARTS,
  RING_PASTELS,
  RING_R,
  ringArc,
  ringSegmentSpan,
} from "@/lib/ring-visual";
import { useT } from "./copy-hooks";

/**
 * The live Discover ring (owner decision 2026-11-10; docs/15 A8 revision, docs/16 approval for
 * `motion` on Discover only). The person's photo sits inside four segments, one per part of the
 * score (docs/14): Distance, Age, Intent, Active. Each segment fills its quarter of the ring by its
 * share (tenths), so it is indicative. No number is ever shown: not on the ring, not in the labels,
 * not in the screen-reader text. Four fixed pastel colours, one per position (2026-11-16 owner
 * reference); speed follows `--motion-duration` (0 turns it off) and the draw is skipped under
 * reduced motion. The same geometry and colours, without the draw-in, are `StaticProfileRing`
 * (profile-ring.tsx) for screens outside Discover, which must not use `motion`.
 */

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
  onPhotoClick,
}: {
  name: string;
  photo: string | null;
  parts: RingParts;
  /** Called when the photo is clicked. */
  onPhotoClick?: () => void;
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
      // Fills the available width (owner reference, 2026-11-16): bigger than before, tighter edges.
      className="relative mx-auto aspect-square w-full max-w-[min(19rem,calc(100vw-30px))]"
      data-testid="discover-ring"
    >
      <svg
        viewBox="0 0 260 260"
        className="absolute inset-0 h-full w-full overflow-visible"
        role="img"
        aria-label={t("ringAria", { name })}
      >
        <defs>
          {RING_PARTS.map((part, i) => (
            <radialGradient key={part.gradientId} id={`${id}-${part.gradientId}`}>
              <stop offset="0%" stopColor={RING_PASTELS[i].from} />
              <stop offset="100%" stopColor={RING_PASTELS[i].to} />
            </radialGradient>
          ))}
        </defs>
        <circle
          cx={RING_CX}
          cy={RING_CX}
          r={RING_R}
          fill="none"
          stroke="var(--color-line)"
          strokeWidth="16"
          opacity=".35"
        />
        {RING_PARTS.map((part, i) => {
          const { from, to } = ringSegmentSpan(i, parts[part.id]);
          return (
            <motion.path
              key={part.id}
              d={ringArc(RING_R, from, to)}
              fill="none"
              stroke={`url(#${id}-${part.gradientId})`}
              strokeWidth="16"
              strokeLinecap="round"
              initial={reduce ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ ...draw, delay: reduce ? 0 : i * seconds }}
            />
          );
        })}
        {RING_PARTS.map((part, i) => (
          <g key={`l-${part.id}`}>
            <path id={`${id}-${part.id}`} d={RING_LABEL_PATHS[i]} fill="none" />
            <text fontSize="12" fontWeight="600" letterSpacing=".6" fill={RING_PASTELS[i].to}>
              <textPath href={`#${id}-${part.id}`} startOffset="50%" textAnchor="middle">
                {t(part.label)}
              </textPath>
            </text>
          </g>
        ))}
      </svg>
      {photo &&
        (onPhotoClick ? (
          // A real button names the tap target for screen readers; the photo inside stays decorative.
          <button
            type="button"
            onClick={onPhotoClick}
            aria-label={t("ringPhotoOpen", { name })}
            className="absolute inset-[16%] size-[68%] rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {/* Tighter photo-to-ring padding (owner reference, 2026-11-16). */}
            <img src={photo} alt="" className="size-full rounded-full border-[3px] border-bg object-cover" />
          </button>
        ) : (
          <img
            src={photo}
            alt=""
            className="absolute inset-[16%] size-[68%] rounded-full border-[3px] border-bg object-cover"
          />
        ))}
    </div>
  );
}
