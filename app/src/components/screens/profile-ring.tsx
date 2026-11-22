import { useId } from "react";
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
 * The same ring as Discover (`discover-ring.tsx`), without the draw-in: `motion` is locked to that
 * one live component (docs/16), so this version for other screens never animates — the segments are
 * simply drawn at their final length. Same four real parts, same fixed pastel colours and
 * positions, same no-number rule. Used today on the Inbox opened-profile view only.
 */
export function StaticProfileRing({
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
  return (
    <div
      className="relative mx-auto aspect-square w-full max-w-[19rem]"
      data-testid="static-profile-ring"
    >
      <svg
        viewBox="0 0 260 260"
        className="absolute inset-0 h-full w-full"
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
            <path
              key={part.id}
              d={ringArc(RING_R, from, to)}
              fill="none"
              stroke={`url(#${id}-${part.gradientId})`}
              strokeWidth="16"
              strokeLinecap="round"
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
      {photo && (
        <img
          src={photo}
          alt={name}
          className="absolute inset-[16%] size-[68%] rounded-full border-[3px] border-bg object-cover"
        />
      )}
    </div>
  );
}
