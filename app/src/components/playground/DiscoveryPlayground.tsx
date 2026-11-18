/**
 * Design Playground only — Discovery mockup.
 *
 * A static, mock-data exploration of the owner's Discovery mockup (2026-11-09), in two layout
 * variations. Variation A matches the mockup closely and is the default; Variation B keeps the
 * same elements with a different placement and density. Nothing here is wired to the app: no data
 * fetching, no scoring, no product rules.
 *
 * The ring (owner decision 2026-11-10): four segments, each filling its quarter of the ring in
 * proportion to a hidden value, with NO numbers anywhere (ring labels, legend, screen-reader text).
 * The owner ruled the scale indicative, not a displayed score. It deliberately draws things the
 * locked rules do not allow in the app: a compatibility ring (docs/15 A8), a LOW / MEDIUM / HIGH scale instead of the three locked
 * badge words (A6), and a percentage chart (A6, A8). The owner asked for the mockup as drawn, as a
 * playground-only exploration. It cannot be adopted into the live app without a new product
 * decision and a change to docs/15 (see docs/demo/WORKLOG.md, 2026-11-09).
 *
 * Wording below is playground sample text, not app wording (the Kit screen does the same), so it
 * is not in `copy.ts`. Controls are Radix (ToggleGroup, Popover, Tooltip); transitions use `motion`.
 * The variation switch lives behind the settings icon so Variation A shows only the mockup.
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Heart, MapPin, Settings, ShieldCheck, User, X } from "lucide-react";
import { Popover, Slider, ToggleGroup, Tooltip } from "radix-ui";
import { useId, useState, type ReactNode } from "react";
import { usePortalContainer } from "@/components/ui";
import { DEFAULT_TIER_COLORS, type RedesignProfile } from "@/lib/playground/types";
import { usePlayground } from "@/lib/playground/store";
import { MOCK_PEOPLE } from "@/lib/playground/mock-data";
import {
  CX,
  DEFAULT_SEGMENT_VALUES,
  arc,
  ringSegments,
  spring,
  type SegmentValues,
} from "./ring-geometry";
import { sectionKey } from "@/lib/playground/section-order";
import { DesignControls, SectionStack } from "./sections";

export type Variation = "A" | "B";
type Level = "low" | "medium" | "high";

// Design Playground only: each level's colour as a CSS variable, with the store default as fallback.
const TIER_VAR: Record<Level, string> = {
  low: `var(--tier-low, ${DEFAULT_TIER_COLORS.low})`,
  medium: `var(--tier-medium, ${DEFAULT_TIER_COLORS.medium})`,
  high: `var(--tier-high, ${DEFAULT_TIER_COLORS.high})`,
};

export const SEGMENTS = ringSegments();

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SERIES_A = [8, 62, 54, 54, 80, 62, 88];
const SERIES_B = [10, 30, 52, 36, 64, 54, 86];

/**
 * The photo in a circle with the four-segment ring. With `labels`, the four values curve around
 * the outside of the ring, as in the mockup; `thin` is the slimmer Variation B ring.
 */
function Ring({
  thin,
  labels,
  values = DEFAULT_SEGMENT_VALUES,
  photo = MOCK_PEOPLE[0].photos[0],
}: {
  thin: boolean;
  labels: boolean;
  values?: SegmentValues;
  photo?: string;
}) {
  const segments = ringSegments(values);
  const id = useId().replace(/:/g, "");
  const stroke = thin ? 6 : 17;
  const R = 88;
  // Labels are always uppercase and coloured to match their segment.
  const text = (s: (typeof segments)[number]) => s.label.toUpperCase();
  const paths: Record<string, string> = {
    compat: arc(106, -45, 45, 1),
    lifestyle: arc(116, 135, 45, 0),
    interests: arc(117, 225, 135, 0),
    values: arc(116, 315, 225, 0),
  };
  return (
    <div
      className="relative mx-auto aspect-square w-full"
      style={{ maxWidth: thin ? "9rem" : "100%" }}
    >
      <svg
        viewBox="0 0 260 260"
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label="Ring with four segments, sized to show how well each fits: Distance, Age, Intent and Active"
      >
        <defs>
          {segments.map((s) => (
            <radialGradient key={`g-${s.id}`} id={`${id}-g-${s.id}`}>
              <stop offset="0%" stopColor={s.gradient.from} />
              <stop offset="100%" stopColor={s.gradient.to} />
            </radialGradient>
          ))}
        </defs>
        {!thin && (
          <>
            <path
              d={arc(120, -62, -26, 1)}
              fill="none"
              stroke="#5b6176"
              strokeWidth="2"
              opacity=".6"
              strokeLinecap="round"
            />
            <path
              d={arc(120, 26, 62, 1)}
              fill="none"
              stroke="#5b6176"
              strokeWidth="2"
              opacity=".6"
              strokeLinecap="round"
            />
          </>
        )}
        <circle
          cx={CX}
          cy={CX}
          r={R}
          fill="none"
          stroke="var(--color-line, #313849)"
          strokeWidth={stroke}
          opacity=".45"
        />
        {segments.map((s) => (
          <path
            key={s.id}
            d={arc(R, s.from, s.to, 1)}
            fill="none"
            stroke={`url(#${id}-g-${s.id})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            style={{ filter: thin ? undefined : `drop-shadow(0 0 7px ${s.colour}99)` }}
          />
        ))}
        {labels &&
          segments.map((s) => (
            <g key={`l-${s.id}`}>
              <path id={`${id}-${s.id}`} d={paths[s.id]} fill="none" />
              <text fontSize="13" letterSpacing=".8" fontWeight="600" fill={s.colour}>
                <textPath href={`#${id}-${s.id}`} startOffset="50%" textAnchor="middle">
                  {text(s)}
                </textPath>
              </text>
            </g>
          ))}
      </svg>
      <img
        src={photo}
        alt=""
        className="absolute rounded-full border-[3px] border-bg object-cover"
        style={{
          inset: thin ? "11%" : "19%",
          width: thin ? "78%" : "62%",
          height: thin ? "78%" : "62%",
        }}
      />
    </div>
  );
}

/** The ring's four segments as a legend (Variation B): names and colours only, no values. */
function RingLegend() {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-1 type-xs text-muted">
      {SEGMENTS.map((s) => (
        <li key={s.id} className="flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-full" style={{ background: s.colour }} />
          {s.label}
        </li>
      ))}
    </ul>
  );
}

/** The card look shared with the You playground: rounded surface, line border. */
export const CARD_CLASS = "rounded-[var(--radius-md,1rem)] border border-line bg-surface text-ink";

function InfoCard({ compact, profile }: { compact: boolean; profile: RedesignProfile }) {
  return (
    <div className="px-0.5">
      <h2 className="font-sans text-2xl font-semibold leading-tight">
        {profile.name}{" "}
        <span className="font-normal text-muted">{profile.age}</span>
      </h2>
      <p className="mt-1 flex items-center gap-1.5 type-sm text-muted">
        <MapPin aria-hidden className="size-3.5 shrink-0" />
        {profile.city}
      </p>
      <p className="mt-0.5 flex items-center gap-1.5 type-sm text-accent">
        <ShieldCheck aria-hidden className="size-3.5 shrink-0" />
        Verified
      </p>
      <p className="mt-2 type-sm">{profile.bio}</p>
      {!compact && profile.interests.length > 0 && (
        <>
          <h3 className="mt-3 text-[10px] font-semibold uppercase tracking-widest text-muted">
            Interests
          </h3>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {profile.interests.map((label) => (
              <li
                key={label}
                className="rounded-full border border-line/60 px-3 py-1 type-sm"
              >
                {label}
              </li>
            ))}
          </ul>
        </>
      )}
      {profile.lookingFor && (
        <>
          <h3 className="mt-3 text-[10px] font-semibold uppercase tracking-widest text-muted">
            Looking For
          </h3>
          <p className="mt-1 type-xs text-ink/90">{profile.lookingFor}</p>
        </>
      )}
    </div>
  );
}

/**
 * Design Playground only: full-screen photo gallery, opened by tapping the ring.
 * Shows each photo at full width; a header with the person's name and a close button.
 */
function PhotoGallery({
  photos,
  name,
  onClose,
}: {
  photos: string[];
  name: string;
  onClose: () => void;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className="absolute inset-0 z-20 flex flex-col overflow-hidden bg-bg"
      initial={reduce ? false : { y: "100%" }}
      animate={{ y: 0 }}
      exit={reduce ? { opacity: 0 } : { y: "100%" }}
      transition={spring}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-line px-3 py-1">
        <p className="font-sans text-base font-semibold text-ink">{name}'s photos</p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close gallery"
          className="grid size-11 place-items-center rounded-full text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <X aria-hidden className="size-5" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto">
        {photos.map((src, i) => (
          <img
            key={i}
            src={src}
            alt=""
            className="w-full object-cover"
            style={{ aspectRatio: "3/4" }}
          />
        ))}
      </div>
    </motion.div>
  );
}

/** Express interest / Not for me action buttons. */
function ActionButtons() {
  return (
    <div className="flex gap-2.5">
      <button
        type="button"
        className="flex flex-1 items-center justify-center gap-2 min-h-12 rounded-full bg-violet-700 font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <Heart aria-hidden className="size-4" /> Express interest
      </button>
      <button
        type="button"
        className="flex flex-1 items-center justify-center gap-2 min-h-12 rounded-full border border-line bg-surface text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <X aria-hidden className="size-4" /> Not for me
      </button>
    </div>
  );
}

/** LOW / MEDIUM / HIGH as a Radix ToggleGroup, with a sliding thumb. `thick` is Variation A. */
export function LevelControl({
  thick,
  label = "Intent level (playground mock)",
}: {
  thick: boolean;
  label?: string;
}) {
  const [level, setLevel] = useState<Level>("medium");
  const group = useId();
  const reduce = useReducedMotion();
  return (
    <ToggleGroup.Root
      type="single"
      value={level}
      onValueChange={(next) => next && setLevel(next as Level)}
      aria-label={label}
      className={`relative grid grid-cols-3 items-center rounded-full bg-gradient-to-r from-violet-700 to-violet-600 p-1 text-white shadow-lg ${thick ? "-mx-4 min-h-12" : "mx-auto min-h-12 w-3/4"}`}
    >
      {(["low", "medium", "high"] as const).map((value) => (
        <ToggleGroup.Item
          key={value}
          value={value}
          className="relative z-10 min-h-11 rounded-full px-2 font-medium uppercase tracking-wide focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {level === value && (
            // Design Playground only: the thumb takes the level's tier colour (live from the Tier colours popover).
            <motion.span
              layoutId={`thumb-${group}`}
              transition={reduce ? { duration: 0 } : spring}
              style={{
                backgroundColor: TIER_VAR[value],
                boxShadow: `0 0 18px color-mix(in srgb, ${TIER_VAR[value]} 65%, transparent)`,
              }}
              className="absolute inset-y-0 inset-x-3 -z-10 rounded-full"
            />
          )}
          {value}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}

/** A placeholder line chart: two fixed series over a week. Not data. */
function AllocationChart({ tall }: { tall: boolean }) {
  const w = 320;
  const h = tall ? 140 : 58;
  const left = 34;
  const pts = (series: number[]) =>
    series.map(
      (v, i) => [left + (i * (w - left - 8)) / 6, 6 + ((100 - v) * (h - 6)) / 100] as const,
    );
  const line = (series: number[]) =>
    pts(series)
      .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(" ");
  return (
    <section
      className={`rounded-[var(--radius-md,1rem)] border border-line bg-surface px-4 pb-1.5 pt-2.5 text-ink ${tall ? "ring-1 ring-accent/40" : ""}`}
    >
      <div className="flex items-baseline justify-between">
        <h2 className="font-sans text-lg font-semibold uppercase tracking-wide">
          Intent Allocation
        </h2>
        <span className="type-sm text-muted">confirm ›</span>
      </div>
      <svg
        viewBox={`0 0 ${w} ${h + 18}`}
        className="mt-1 w-full"
        role="img"
        aria-label="Placeholder chart of two series, Monday to Sunday"
      >
        {[0, 25, 56, 75, 100].map((tick) => {
          const y = 6 + ((100 - tick) * (h - 6)) / 100;
          return (
            <g key={tick}>
              <line
                x1={left}
                x2={w - 8}
                y1={y}
                y2={y}
                stroke="var(--color-line, #313849)"
                strokeWidth=".6"
              />
              <text
                x={left - 4}
                y={y + 3}
                textAnchor="end"
                fontSize="8"
                fill="var(--color-muted, #a6adc2)"
              >
                {tick}%
              </text>
            </g>
          );
        })}
        <polygon
          points={`${line(SERIES_A)} ${w - 8},${h} ${left},${h}`}
          fill="#7cc7ff"
          opacity=".13"
        />
        <polyline points={line(SERIES_A)} fill="none" stroke="#7cc7ff" strokeWidth="1.8" />
        <polyline points={line(SERIES_B)} fill="none" stroke="#ff7a8a" strokeWidth="1.8" />
        {pts(SERIES_A).map(([x, y], i) => (
          <circle key={`a${i}`} cx={x} cy={y} r="2.4" fill="#7cc7ff" />
        ))}
        {pts(SERIES_B).map(([x, y], i) => (
          <circle key={`b${i}`} cx={x} cy={y} r="2.4" fill="#ff7a8a" />
        ))}
        {WEEK.map((day, i) => (
          <text
            key={day}
            x={left + (i * (w - left - 8)) / 6}
            y={h + 13}
            textAnchor="middle"
            fontSize="8.5"
            fill="var(--color-muted, #a6adc2)"
          >
            {day}
          </text>
        ))}
      </svg>
    </section>
  );
}

/**
 * The settings gear: it opens the playground-only variation switch (Radix Popover and Tooltip), plus
 * any extra settings passed as children. Used by the top bar and by screens without one.
 */
export function VariationMenu({
  variation,
  onVariation,
  caption = "Design Playground only — Discovery mockup",
  children,
}: {
  variation: Variation;
  onVariation: (v: Variation) => void;
  caption?: string;
  /** Extra playground-only settings shown under the variation switch. */
  children?: ReactNode;
}) {
  const container = usePortalContainer();
  return (
    <Tooltip.Provider delayDuration={200}>
      <Popover.Root>
        <Tooltip.Root>
          <Tooltip.Trigger asChild>
            <Popover.Trigger
              aria-label="Settings: choose the layout variation (playground)"
              className="grid size-11 place-items-center rounded-full text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Settings aria-hidden className="size-6" />
            </Popover.Trigger>
          </Tooltip.Trigger>
          <Tooltip.Portal container={container}>
            <Tooltip.Content
              side="bottom"
              align="end"
              collisionPadding={8}
              sideOffset={6}
              className="z-50 rounded-lg bg-ink px-2 py-1 type-xs text-bg"
            >
              Layout variation
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
        <Popover.Portal container={container}>
          <Popover.Content
            align="end"
            sideOffset={6}
            className="z-50 grid gap-2 rounded-2xl border border-line bg-surface p-3 text-ink shadow-2xl"
          >
            <p className="type-xs text-muted">{caption}</p>
            <ToggleGroup.Root
              type="single"
              value={variation}
              onValueChange={(next) => next && onVariation(next as Variation)}
              aria-label="Discovery layout variation"
              className="flex gap-1 rounded-full border border-line p-1"
            >
              {(["A", "B"] as const).map((v) => (
                <ToggleGroup.Item
                  key={v}
                  value={v}
                  className="min-h-11 flex-1 rounded-full px-4 type-sm data-[state=on]:bg-ink data-[state=on]:text-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Variation {v}
                </ToggleGroup.Item>
              ))}
            </ToggleGroup.Root>
            {children}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </Tooltip.Provider>
  );
}

/** The top bar: a user icon, the app name and the settings gear (see VariationMenu). */
export function TopBar({
  variation,
  onVariation,
  caption,
  children,
}: {
  variation: Variation;
  onVariation: (v: Variation) => void;
  caption?: string;
  /** Extra playground-only settings shown under the variation switch. */
  children?: ReactNode;
}) {
  return (
    <header className="flex items-center justify-between px-1">
      <User aria-hidden className="size-6 text-muted" />
      <h1 className="font-sans text-2xl font-semibold tracking-wide text-ink">INTENTS</h1>
      <VariationMenu variation={variation} onVariation={onVariation} caption={caption}>
        {children}
      </VariationMenu>
    </header>
  );
}

export function BottomBar({ active = "Discover" }: { active?: string }) {
  return (
    <nav
      aria-label="Mock navigation"
      className="mt-auto flex justify-around border-t border-line pt-2.5 type-sm text-muted"
    >
      {["Discover", "Inbox", "Chat", "You"].map((tab) => (
        <span key={tab} className={tab === active ? "text-ink" : undefined}>
          {tab}
        </span>
      ))}
    </nav>
  );
}

/** Variation A: the mockup. Curved ring labels, the thick pill overlapping the card edges, a small chart. */
export function VariationA({
  design = false,
  values = DEFAULT_SEGMENT_VALUES,
  profile,
  hidden = [],
  onGallery,
}: {
  design?: boolean;
  values?: SegmentValues;
  profile: RedesignProfile;
  hidden?: string[];
  onGallery?: () => void;
}) {
  return (
    <SectionStack
      layoutKey={sectionKey("discovery", "A")}
      design={design}
      hidden={hidden}
      className="flex flex-col gap-[var(--preset-gap,0.5rem)]"
      sections={[
        {
          id: "ring",
          label: "Photo ring",
          node: (
            <button
              type="button"
              onClick={onGallery}
              className="w-full cursor-pointer"
              aria-label="View full photos"
            >
              <Ring thin={false} labels values={values} photo={MOCK_PEOPLE[0].photos[0]} />
            </button>
          ),
        },
        { id: "card", label: "Profile card", node: <InfoCard compact={false} profile={profile} /> },
        { id: "actions", label: "Action buttons", node: <ActionButtons /> },
        { id: "level", label: "Intent level", node: <LevelControl thick /> },
        { id: "chart", label: "Intent allocation chart", node: <AllocationChart tall={false} /> },
      ]}
    />
  );
}

/** Variation B: the same elements, denser: a thin ring beside its legend, a compact control, a bigger chart. */
export function VariationB({
  design = false,
  values = DEFAULT_SEGMENT_VALUES,
  profile,
  hidden = [],
  onGallery,
}: {
  design?: boolean;
  values?: SegmentValues;
  profile: RedesignProfile;
  hidden?: string[];
  onGallery?: () => void;
}) {
  return (
    <SectionStack
      layoutKey={sectionKey("discovery", "B")}
      design={design}
      hidden={hidden}
      className="flex flex-col gap-[var(--preset-gap,0.75rem)]"
      sections={[
        {
          id: "ring",
          label: "Photo ring and legend",
          node: (
            <button
              type="button"
              onClick={onGallery}
              className="flex w-full cursor-pointer items-center gap-4 text-left"
              aria-label="View full photos"
            >
              <div className="w-2/5 shrink-0">
                <Ring thin labels={false} values={values} photo={MOCK_PEOPLE[0].photos[0]} />
              </div>
              <RingLegend />
            </button>
          ),
        },
        { id: "card", label: "Profile card", node: <InfoCard compact profile={profile} /> },
        { id: "actions", label: "Action buttons", node: <ActionButtons /> },
        { id: "level", label: "Intent level", node: <LevelControl thick={false} /> },
        { id: "chart", label: "Intent allocation chart", node: <AllocationChart tall /> },
      ]}
    />
  );
}

/**
 * Design Playground only: one slider per ring segment, to try other proportions. Only the length
 * changes; each pill stays centred on its slot and its label stays centred on the pill. The values
 * are never shown on the ring (names only).
 */
function RingLengths({
  values,
  onChange,
}: {
  values: SegmentValues;
  onChange: (next: SegmentValues) => void;
}) {
  return (
    <div className="grid gap-2 border-t border-line pt-2">
      <p className="type-sm font-semibold">Ring segment lengths</p>
      {SEGMENTS.map((s) => (
        <label key={s.id} className="grid gap-1 type-sm">
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2 rounded-full" style={{ background: s.colour }} />
            {s.label}
          </span>
          <Slider.Root
            min={5}
            max={100}
            step={1}
            value={[values[s.id]]}
            onValueChange={([next]) => onChange({ ...values, [s.id]: next })}
            aria-label={`${s.label} length`}
            className="relative flex h-11 touch-none items-center"
          >
            <Slider.Track className="relative h-1.5 grow rounded-full bg-line">
              <Slider.Range className="absolute h-full rounded-full bg-accent" />
            </Slider.Track>
            <Slider.Thumb
              aria-label={`${s.label} length`}
              className="block size-5 rounded-full bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            />
          </Slider.Root>
        </label>
      ))}
      <button
        type="button"
        onClick={() => onChange(DEFAULT_SEGMENT_VALUES)}
        className="min-h-11 rounded-full border border-line px-4 type-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Reset ring lengths
      </button>
    </div>
  );
}

/** The wrapper: Variation A on load; the settings icon opens the switch; `motion` animates the change. */
export function DiscoveryPlayground() {
  const [variation, setVariation] = useState<Variation>("A");
  const [design, setDesign] = useState(false);
  const [galOpen, setGalOpen] = useState(false);
  const reduce = useReducedMotion();

  const discoverProfile = usePlayground((s) => s.redesign.discoverProfile);
  const ring = usePlayground((s) => s.redesign.ring);
  const hiddenSections = usePlayground((s) => s.redesign.hiddenSections);
  const setRedesignRing = usePlayground((s) => s.setRedesignRing);

  const lKey = sectionKey("discovery", variation);
  const hidden = hiddenSections[lKey] ?? [];
  const values: SegmentValues = {
    compat: ring.compat,
    lifestyle: ring.lifestyle,
    interests: ring.interests,
    values: ring.values,
  };

  // Design Playground only: the main horizontal padding follows the layout preset.
  return (
    <div className="relative flex min-h-full flex-col gap-2.5 px-3 pb-3 pt-1 text-ink">
      <TopBar variation={variation} onVariation={setVariation}>
        <DesignControls
          layoutKey={lKey}
          design={design}
          onDesign={setDesign}
        />
        <RingLengths values={values} onChange={(next) => setRedesignRing(next)} />
      </TopBar>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={variation}
          layout={!reduce}
          initial={reduce ? false : { opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
          transition={reduce ? { duration: 0 } : spring}
        >
          {variation === "A" ? (
            <VariationA
              design={design}
              values={values}
              profile={discoverProfile}
              hidden={hidden}
              onGallery={() => setGalOpen(true)}
            />
          ) : (
            <VariationB
              design={design}
              values={values}
              profile={discoverProfile}
              hidden={hidden}
              onGallery={() => setGalOpen(true)}
            />
          )}
        </motion.div>
      </AnimatePresence>
      <BottomBar active="Discover" />
      <AnimatePresence>
        {galOpen && (
          <PhotoGallery
            photos={MOCK_PEOPLE[0].photos}
            name={discoverProfile.name}
            onClose={() => setGalOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
