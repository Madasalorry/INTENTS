/**
 * Design Playground only — Discovery mockup.
 *
 * A static, mock-data exploration of the owner's Discovery mockup (2026-11-09), in two layout
 * variations. Nothing here is wired to the app: no data fetching, no scoring, no product rules.
 *
 * It deliberately draws things the locked rules do not allow in the app: compatibility
 * percentages and a ring (docs/15 A8), a LOW / MEDIUM / HIGH scale instead of the three locked
 * badge words (A6), and a percentage chart (A6, A8). The owner asked for the mockup as drawn, as a
 * playground-only exploration. It cannot be adopted into the live app without a new product
 * decision and a change to docs/15 (see docs/demo/WORKLOG.md, 2026-11-09).
 *
 * Wording below is playground sample text, not app wording (the Kit screen does the same), so it
 * is not in `copy.ts`. Controls are Radix (ToggleGroup); transitions use `motion`.
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Settings, User } from "lucide-react";
import { ToggleGroup } from "radix-ui";
import { useId, useState } from "react";
import { MOCK_PEOPLE } from "@/lib/playground/mock-data";

type Variation = "A" | "B";
type Level = "low" | "medium" | "high";

const SARAH = {
  name: "Sarah",
  age: 26,
  city: "Los Angeles, CA",
  bio: "Hey! I'm a foodie, art lover...",
  interests: [
    { emoji: "🥾", label: "Hiking", tone: "bg-sky-900/50" },
    { emoji: "🍣", label: "Sushi", tone: "bg-rose-900/50" },
    { emoji: "🖼️", label: "Modern Art", tone: "bg-amber-900/50" },
    { emoji: "🐶", label: "Dogs", tone: "bg-lime-900/50" },
  ],
  lookingFor: "Serious Dating • Genuine Connection • Common Values",
  photo: MOCK_PEOPLE[0].photos[0],
};

/** The mockup's four ring segments, as degrees clockwise from the top. */
const SEGMENTS = [
  { id: "compat", label: "Compatibility", value: 92, from: -52, to: 52, colour: "#7cc7ff" },
  { id: "lifestyle", label: "Lifestyle", value: 91, from: 58, to: 124, colour: "#8f8cff" },
  { id: "interests", label: "Interests", value: 94, from: 130, to: 230, colour: "#a96bff" },
  { id: "values", label: "Values", value: 90, from: 236, to: 302, colour: "#6f7dff" },
] as const;

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SERIES_A = [8, 62, 54, 54, 80, 62, 88];
const SERIES_B = [10, 30, 52, 36, 64, 54, 86];

const spring = { type: "spring", stiffness: 260, damping: 28 } as const;

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return [cx + r * Math.sin(rad), cy - r * Math.cos(rad)] as const;
}

function arc(cx: number, cy: number, r: number, from: number, to: number) {
  const [x0, y0] = polar(cx, cy, r, from);
  const [x1, y1] = polar(cx, cy, r, to);
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

/** The photo in a circle with a four-segment ring. `thin` is the Variation B ring. */
function Ring({ thin }: { thin: boolean }) {
  const stroke = thin ? 5 : 13;
  return (
    <div
      className="relative mx-auto aspect-square w-full"
      style={{ maxWidth: thin ? "10rem" : "17rem" }}
    >
      <svg
        viewBox="0 0 200 200"
        className="absolute inset-0 h-full w-full"
        role="img"
        aria-label="Ring with four segments: Compatibility, Lifestyle, Interests and Values"
      >
        <circle
          cx="100"
          cy="100"
          r="86"
          fill="none"
          stroke="var(--color-line, #313849)"
          strokeWidth={stroke}
          opacity=".5"
        />
        {SEGMENTS.map((s) => (
          <path
            key={s.id}
            d={arc(100, 100, 86, s.from, s.to)}
            fill="none"
            stroke={s.colour}
            strokeWidth={stroke}
            strokeLinecap="round"
            style={{ filter: thin ? undefined : `drop-shadow(0 0 6px ${s.colour}88)` }}
          />
        ))}
      </svg>
      <img
        src={SARAH.photo}
        alt=""
        className="absolute rounded-full border-4 border-bg object-cover"
        style={{
          inset: thin ? "11%" : "17%",
          width: thin ? "78%" : "66%",
          height: thin ? "78%" : "66%",
        }}
      />
    </div>
  );
}

/** The ring's four values: around the ring in A, a compact legend in B. */
function RingLabels({ legend }: { legend: boolean }) {
  return (
    <ul
      className={
        legend
          ? "grid grid-cols-2 gap-x-4 gap-y-1 type-xs text-muted"
          : "flex flex-wrap justify-center gap-x-4 gap-y-1 type-xs text-muted"
      }
    >
      {SEGMENTS.map((s) => (
        <li key={s.id} className="flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-full" style={{ background: s.colour }} />
          {s.label}: <span className="text-ink">{s.value}%</span>
        </li>
      ))}
    </ul>
  );
}

function InfoCard({ compact }: { compact: boolean }) {
  return (
    <section className="rounded-[var(--radius-md,1rem)] border border-line bg-surface p-4 text-ink">
      <h2 className="font-display type-3xl">
        {SARAH.name}, {SARAH.age}
      </h2>
      <p className="text-muted">{SARAH.city}</p>
      <p>{SARAH.bio}</p>
      {!compact && (
        <>
          <h3 className="mt-3 font-semibold">Interests</h3>
          <ul className="mt-1 flex flex-wrap gap-2">
            {SARAH.interests.map((i) => (
              <li key={i.label} className={`rounded-full px-3 py-1 type-sm ${i.tone}`}>
                <span aria-hidden>{i.emoji} </span>
                {i.label}
              </li>
            ))}
          </ul>
        </>
      )}
      <h3 className="mt-3 font-semibold">Looking For</h3>
      <p className="type-sm text-muted">{SARAH.lookingFor}</p>
    </section>
  );
}

/** LOW / MEDIUM / HIGH as a Radix ToggleGroup, with a sliding thumb. `thick` is Variation A. */
function LevelControl({ thick }: { thick: boolean }) {
  const [level, setLevel] = useState<Level>("medium");
  const group = useId();
  const reduce = useReducedMotion();
  return (
    <ToggleGroup.Root
      type="single"
      value={level}
      onValueChange={(next) => next && setLevel(next as Level)}
      aria-label="Intent level (playground mock)"
      className={`relative grid grid-cols-3 items-center rounded-full bg-gradient-to-r from-violet-700 to-fuchsia-700 p-1.5 text-white ${thick ? "-mx-3 min-h-16" : "mx-auto min-h-12 w-3/4"}`}
    >
      {(["low", "medium", "high"] as const).map((value) => (
        <ToggleGroup.Item
          key={value}
          value={value}
          className="relative z-10 min-h-11 rounded-full px-2 font-semibold uppercase tracking-wide focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {level === value && (
            <motion.span
              layoutId={`thumb-${group}`}
              transition={reduce ? { duration: 0 } : spring}
              className="absolute inset-0 -z-10 rounded-full bg-gradient-to-b from-orange-400 to-rose-500 shadow-lg"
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
  const h = tall ? 170 : 96;
  const left = 34;
  const pts = (series: number[]) =>
    series.map(
      (v, i) => [left + (i * (w - left - 8)) / 6, 8 + ((100 - v) * (h - 8)) / 100] as const,
    );
  const line = (series: number[]) =>
    pts(series)
      .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(" ");
  return (
    <section
      className={`rounded-[var(--radius-md,1rem)] border border-line bg-surface p-4 text-ink ${tall ? "ring-1 ring-accent/40" : ""}`}
    >
      <div className="flex items-baseline justify-between">
        <h2 className="font-semibold uppercase tracking-wide">Intent Allocation</h2>
        <span className="type-sm text-muted">confirm ›</span>
      </div>
      <svg
        viewBox={`0 0 ${w} ${h + 22}`}
        className="mt-2 w-full"
        role="img"
        aria-label="Placeholder chart of two series, Monday to Sunday"
      >
        {[0, 25, 56, 75, 100].map((tick) => {
          const y = 8 + ((100 - tick) * (h - 8)) / 100;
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
          opacity=".12"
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
            y={h + 16}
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

function TopBar() {
  return (
    <header className="flex items-center justify-between px-1 pb-1">
      <User aria-hidden className="size-6 text-muted" />
      <h1 className="font-display type-2xl tracking-widest text-ink">INTENTS</h1>
      <Settings aria-hidden className="size-6 text-muted" />
    </header>
  );
}

function BottomBar() {
  return (
    <nav
      aria-label="Mock navigation"
      className="mt-1 flex justify-around border-t border-line pt-3 type-sm text-muted"
    >
      {["Matches", "Explore", "Messages", "Profile"].map((tab, i) => (
        <span key={tab} className={i === 0 ? "text-ink" : undefined}>
          {tab}
        </span>
      ))}
    </nav>
  );
}

/** Variation A: a large ring, the thick LOW / MEDIUM / HIGH pill under the card, a small chart. */
export function VariationA() {
  return (
    <div className="flex flex-col gap-4">
      <Ring thin={false} />
      <RingLabels legend={false} />
      <InfoCard compact={false} />
      <LevelControl thick />
      <AllocationChart tall={false} />
    </div>
  );
}

/** Variation B: a thinner ring, a compact control, and a more prominent chart. */
export function VariationB() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <div className="w-2/5 shrink-0">
          <Ring thin />
        </div>
        <RingLabels legend />
      </div>
      <InfoCard compact />
      <LevelControl thick={false} />
      <AllocationChart tall />
    </div>
  );
}

/** The wrapper: Variation A on load, a Radix toggle to switch, `motion` for the transition. */
export function DiscoveryPlayground() {
  const [variation, setVariation] = useState<Variation>("A");
  const reduce = useReducedMotion();
  return (
    <div className="flex flex-col gap-3 px-[var(--page-padding,1rem)] pb-6 pt-2 text-ink">
      <TopBar />
      <ToggleGroup.Root
        type="single"
        value={variation}
        onValueChange={(next) => next && setVariation(next as Variation)}
        aria-label="Discovery layout variation"
        className="mx-auto flex gap-1 rounded-full border border-line bg-surface p-1"
      >
        {(["A", "B"] as const).map((v) => (
          <ToggleGroup.Item
            key={v}
            value={v}
            className="min-h-11 rounded-full px-4 type-sm data-[state=on]:bg-ink data-[state=on]:text-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Variation {v}
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
      <p className="text-center type-xs text-muted">Design Playground only — Discovery mockup</p>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={variation}
          layout={!reduce}
          initial={reduce ? false : { opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
          transition={reduce ? { duration: 0 } : spring}
        >
          {variation === "A" ? <VariationA /> : <VariationB />}
        </motion.div>
      </AnimatePresence>
      <BottomBar />
    </div>
  );
}
