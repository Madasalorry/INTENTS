/**
 * Design Playground only — You page, Discovery style.
 *
 * A mock-data redesign of the You (profile edit) page in the visual language of the Discovery
 * mockup: dark rounded cards, a circular photo in a ring, name, location and bio, interest pills,
 * a "Looking For" line and the LOW / MEDIUM / HIGH control. Variation A stays close to Discovery
 * and is the default; Variation B is a denser layout of the same elements. Nothing here saves,
 * fetches or reads the app: edits live in this component's state and are lost on reload.
 *
 * The ring is a plain decorative ring with no numbers (docs/15 A8: no compatibility scores). The
 * LOW / MEDIUM / HIGH control follows the owner's Discovery exception: playground only, not
 * adoptable into the live app without a product decision (see docs/demo/WORKLOG.md, 2026-11-09).
 * The "Recent intent allocations" graph (your own last 7 days) is settled by owner decision 2026-11-09
 * (docs/12 and docs/15 A10); see the note above that component. The live app does not have it yet.
 *
 * It reuses the Discovery pieces (spring, arc, ring geometry, card class, level control, top bar,
 * bottom bar). Wording is playground sample text, not app wording, so it is not in `copy.ts`.
 * Controls are Radix (ToggleGroup, Popover, Tooltip); transitions use `motion`.
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { MapPin, ShieldCheck, X } from "lucide-react";
import { ToggleGroup } from "radix-ui";
import { useState } from "react";
import { MOCK_YOU } from "@/lib/playground/mock-data";
import { usePlayground } from "@/lib/playground/store";
import {
  BottomBar,
  CARD_CLASS,
  LevelControl,
  SEGMENTS,
  TopBar,
  type Variation,
} from "./DiscoveryPlayground";
import { arc, spring } from "./ring-geometry";
import { sectionKey } from "@/lib/playground/section-order";
import { DesignControls, SectionStack } from "./sections";

type Mode = "edit" | "preview";

const CAPTION = "Design Playground only — You page, Discovery style";
const LOOKING_FOR = ["Serious Dating", "Genuine Connection", "Common Values", "Casual", "Drinks"];
const PILL_TONES = [
  "bg-sky-900/60",
  "bg-rose-900/60",
  "bg-fuchsia-900/50",
  "bg-lime-900/50",
  "bg-amber-900/40",
];

const FIELD =
  "min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const LABEL = "grid gap-1 type-sm text-muted";

/** The ring around the photo, decorative only: the same four segments, no labels and no numbers. */
function PhotoRing({ size, thin }: { size: string; thin: boolean }) {
  const stroke = thin ? 6 : 15;
  return (
    <div className="relative mx-auto aspect-square w-full" style={{ maxWidth: size }}>
      <svg viewBox="0 0 260 260" aria-hidden className="absolute inset-0 h-full w-full">
        <circle
          cx="130"
          cy="130"
          r="94"
          fill="none"
          stroke="var(--color-line, #313849)"
          strokeWidth={stroke}
          opacity=".45"
        />
        {SEGMENTS.map((s) => (
          <path
            key={s.id}
            d={arc(94, s.from, s.to, 1)}
            fill="none"
            stroke={s.colour}
            strokeWidth={stroke}
            strokeLinecap="round"
            style={{ filter: thin ? undefined : `drop-shadow(0 0 7px ${s.colour}99)` }}
          />
        ))}
      </svg>
      <img
        src={MOCK_YOU.photos[0]}
        alt=""
        className="absolute rounded-full border-[3px] border-bg object-cover"
        style={{
          inset: thin ? "12%" : "20%",
          width: thin ? "76%" : "60%",
          height: thin ? "76%" : "60%",
        }}
      />
    </div>
  );
}

type Profile = {
  name: string;
  age: string;
  city: string;
  bio: string;
  interests: string[];
  looking: string[];
};

function Pills({
  interests,
  onRemove,
}: {
  interests: string[];
  onRemove?: (label: string) => void;
}) {
  const reduce = useReducedMotion();
  return (
    <ul className="flex flex-wrap gap-2">
      <AnimatePresence initial={false}>
        {interests.map((label, i) => (
          <motion.li
            key={label}
            layout={!reduce}
            initial={reduce ? false : { opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
            transition={reduce ? { duration: 0 } : spring}
            className={`flex items-center gap-1 rounded-full py-1 pl-3 type-sm ${PILL_TONES[i % PILL_TONES.length]} ${onRemove ? "pr-1" : "pr-3"}`}
          >
            {label}
            {onRemove && (
              <button
                type="button"
                aria-label={`Remove ${label}`}
                onClick={() => onRemove(label)}
                className="relative grid size-6 place-items-center rounded-full text-ink/80 before:absolute before:-inset-2.5 before:content-[''] focus-visible:outline-2 focus-visible:outline-accent"
              >
                <X aria-hidden className="size-3.5" />
              </button>
            )}
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

/** "Looking For" as a Radix ToggleGroup of chips (several can be on), shown as a line in the preview. */
function LookingFor({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  return (
    <ToggleGroup.Root
      type="multiple"
      value={value}
      onValueChange={onChange}
      aria-label="Looking for (playground mock)"
      className="flex flex-wrap gap-2"
    >
      {LOOKING_FOR.map((label) => (
        <ToggleGroup.Item
          key={label}
          value={label}
          className="min-h-11 rounded-full border border-line px-3 type-sm data-[state=on]:border-transparent data-[state=on]:bg-ink data-[state=on]:text-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}

function AddInterest({ onAdd }: { onAdd: (label: string) => void }) {
  const [text, setText] = useState("");
  const submit = () => {
    const label = text.trim().slice(0, 30);
    if (label) onAdd(label);
    setText("");
  };
  return (
    <div className="flex gap-2">
      <input
        aria-label="Add an interest"
        value={text}
        maxLength={30}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => event.key === "Enter" && submit()}
        placeholder="Add an interest"
        className={FIELD}
      />
      <motion.button
        type="button"
        whileTap={{ scale: 0.97 }}
        onClick={submit}
        className="min-h-11 shrink-0 rounded-full border border-line px-4 type-sm text-ink"
      >
        Add
      </motion.button>
    </div>
  );
}

/** The edit form: Variation A stacks the fields; Variation B pairs them up. */
function EditForm({
  p,
  set,
  dense,
}: {
  p: Profile;
  set: (patch: Partial<Profile>) => void;
  dense: boolean;
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <section className={`${CARD_CLASS} grid gap-3 p-3.5`}>
        <div className={dense ? "grid grid-cols-[1fr_5.5rem] gap-2" : "grid gap-3"}>
          <label className={LABEL}>
            Name
            <input
              className={FIELD}
              value={p.name}
              onChange={(e) => set({ name: e.target.value })}
            />
          </label>
          <label className={LABEL}>
            Age
            <input
              className={FIELD}
              inputMode="numeric"
              value={p.age}
              onChange={(e) => set({ age: e.target.value.replace(/\D/g, "").slice(0, 2) })}
            />
          </label>
        </div>
        <label className={LABEL}>
          Location
          <input className={FIELD} value={p.city} onChange={(e) => set({ city: e.target.value })} />
        </label>
        <label className={LABEL}>
          Bio
          <textarea
            className={`${FIELD} py-2`}
            rows={dense ? 2 : 3}
            value={p.bio}
            onChange={(e) => set({ bio: e.target.value })}
          />
        </label>
      </section>
      <section className={`${CARD_CLASS} grid gap-2 p-3.5`}>
        <h3 className="font-semibold">Interests</h3>
        <Pills
          interests={p.interests}
          onRemove={(label) => set({ interests: p.interests.filter((i) => i !== label) })}
        />
        {p.interests.length < 8 && (
          <AddInterest
            onAdd={(label) =>
              !p.interests.includes(label) && set({ interests: [...p.interests, label] })
            }
          />
        )}
      </section>
      <section className={`${CARD_CLASS} grid gap-2 p-3.5`}>
        <h3 className="font-semibold">Looking For</h3>
        <LookingFor value={p.looking} onChange={(looking) => set({ looking })} />
      </section>
    </div>
  );
}

/** How the profile looks to others, in the Discovery card style. */
function Preview({ p, dense }: { p: Profile; dense: boolean }) {
  return (
    <div className="px-0.5">
      <h2 className="font-sans text-2xl font-semibold leading-tight">
        {p.name || "Your name"}{" "}
        {p.age && <span className="font-normal text-muted">{p.age}</span>}
      </h2>
      {p.city && (
        <p className="mt-1 flex items-center gap-1.5 type-sm text-muted">
          <MapPin aria-hidden className="size-3.5 shrink-0" />
          {p.city}
        </p>
      )}
      <p className="mt-0.5 flex items-center gap-1.5 type-sm text-accent">
        <ShieldCheck aria-hidden className="size-3.5 shrink-0" />
        Verified
      </p>
      {p.bio && <p className="mt-2 type-sm">{p.bio}</p>}
      {!dense && p.interests.length > 0 && (
        <>
          <h3 className="mt-3 text-[10px] font-semibold uppercase tracking-widest text-muted">
            Interests
          </h3>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {p.interests.map((label) => (
              <li key={label} className="rounded-full border border-line/60 px-3 py-1 type-sm">
                {label}
              </li>
            ))}
          </ul>
        </>
      )}
      {p.looking.length > 0 && (
        <>
          <h3 className="mt-3 text-[10px] font-semibold uppercase tracking-widest text-muted">
            Looking For
          </h3>
          <p className="mt-1 type-xs text-ink/90">{p.looking.join(" · ")}</p>
        </>
      )}
    </div>
  );
}

/** The photo, ring and name: stacked and large in A, side by side and small in B. */
function Header({ p, dense }: { p: Profile; dense: boolean }) {
  return dense ? (
    <div className="flex items-center gap-3">
      <div className="w-1/4 shrink-0">
        <PhotoRing size="6.5rem" thin />
      </div>
      <div className="min-w-0">
        <p className="truncate font-sans text-xl font-medium">
          {p.name || "Your name"}
          {p.age ? `, ${p.age}` : ""}
        </p>
        <button
          type="button"
          className="min-h-11 rounded-full border border-line px-3 type-sm text-ink"
        >
          Change photo
        </button>
      </div>
    </div>
  ) : (
    <div className="grid justify-items-center gap-1">
      <PhotoRing size="11rem" thin={false} />
      <button
        type="button"
        className="min-h-11 rounded-full border border-line px-4 type-sm text-ink"
      >
        Change photo
      </button>
    </div>
  );
}

/** Your own allocations over the last 7 days. Sample numbers, one point per day, 0 to the daily limit of 10. */
const RECENT_ALLOCATIONS = [2, 5, 0, 7, 3, 6, 4];
const RECENT_LABELS = ["6d", "5d", "4d", "3d", "2d", "1d", "Today"];

/**
 * A graph of your last 7 days of allocations: tokens allocated each day, so you can see your own
 * rhythm. Private to you (the sender's own view, docs/15 A10); nobody else sees it. Settled by owner
 * decision 2026-11-09 (docs/15 A10, docs/12): a plain line of tokens per day, 0 to the daily limit of
 * 10, with no levels, names, totals or comparison, and never the word "Spent".
 */
function RecentAllocations({ dense }: { dense: boolean }) {
  const w = 320;
  const h = dense ? 64 : 96;
  const left = 22;
  const max = 10;
  const x = (i: number) => left + (i * (w - left - 8)) / (RECENT_ALLOCATIONS.length - 1);
  const y = (v: number) => 6 + ((max - v) * (h - 6)) / max;
  const line = RECENT_ALLOCATIONS.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return (
    <section className={`${CARD_CLASS} px-4 pb-2 pt-3`}>
      <h3 className="font-semibold">Recent intent allocations</h3>
      <p className="type-xs text-muted">Last 7 days. Only you see this.</p>
      <svg
        viewBox={`0 0 ${w} ${h + 18}`}
        className="mt-1 w-full"
        role="img"
        aria-label={`Your intent allocations over the last 7 days, oldest first: ${RECENT_ALLOCATIONS.join(", ")}`}
      >
        {[0, 5, 10].map((tick) => (
          <g key={tick}>
            <line
              x1={left}
              x2={w - 8}
              y1={y(tick)}
              y2={y(tick)}
              stroke="var(--color-line, #313849)"
              strokeWidth=".6"
            />
            <text
              x={left - 4}
              y={y(tick) + 3}
              textAnchor="end"
              fontSize="8"
              fill="var(--color-muted, #a6adc2)"
            >
              {tick}
            </text>
          </g>
        ))}
        <polygon
          points={`${line} ${x(RECENT_ALLOCATIONS.length - 1)},${h} ${left},${h}`}
          fill="#8f8cff"
          opacity=".14"
        />
        <polyline points={line} fill="none" stroke="#8f8cff" strokeWidth="1.8" />
        {RECENT_ALLOCATIONS.map((v, i) => (
          <circle key={RECENT_LABELS[i]} cx={x(i)} cy={y(v)} r="2.6" fill="#8f8cff" />
        ))}
        {RECENT_LABELS.map((label, i) => (
          <text
            key={label}
            x={x(i)}
            y={h + 13}
            textAnchor={i === RECENT_LABELS.length - 1 ? "end" : "middle"}
            fontSize="8.5"
            fill="var(--color-muted, #a6adc2)"
          >
            {label}
          </text>
        ))}
      </svg>
    </section>
  );
}

export function YouPlayground() {
  const [variation, setVariation] = useState<Variation>("A");
  const [mode, setMode] = useState<Mode>("edit");
  const [saved, setSaved] = useState(false);
  const [design, setDesign] = useState(false);
  const youProfile = usePlayground((s) => s.redesign.youProfile);
  const setRedesignYouProfile = usePlayground((s) => s.setRedesignYouProfile);
  const hiddenSections = usePlayground((s) => s.redesign.hiddenSections);
  const [profile, setProfile] = useState<Profile>({
    name: youProfile.name,
    age: youProfile.age,
    city: youProfile.city,
    bio: youProfile.bio,
    interests: [...youProfile.interests],
    looking: youProfile.lookingFor
      ? youProfile.lookingFor.split("·").map((s) => s.trim()).filter(Boolean)
      : ["Serious Dating", "Genuine Connection"],
  });
  const reduce = useReducedMotion();
  const dense = variation === "B";
  const lKey = sectionKey("you", variation);
  const hidden = hiddenSections[lKey] ?? [];
  const set = (patch: Partial<Profile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      // Schedule the store sync outside the React setState callback to avoid cascade.
      queueMicrotask(() =>
        setRedesignYouProfile({
          name: next.name,
          age: next.age,
          city: next.city,
          bio: next.bio,
          interests: next.interests,
          lookingFor: next.looking.join(" · "),
        }),
      );
      return next;
    });
    setSaved(false);
  };
  const t = reduce ? { duration: 0 } : spring;
  // Design Playground only: the main horizontal padding follows the layout preset.
  return (
    <div className="flex min-h-full flex-col gap-2.5 px-[var(--preset-pad,var(--page-padding,1rem))] pb-3 pt-1 text-ink">
      <TopBar variation={variation} onVariation={setVariation} caption={CAPTION}>
        <DesignControls layoutKey={lKey} design={design} onDesign={setDesign} />
      </TopBar>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={variation}
          layout={!reduce}
          initial={reduce ? false : { opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
          transition={t}
          className="flex flex-col gap-2.5"
        >
          {/* Design Playground only: the section gap (A and B) follows the layout preset. */}
          <SectionStack
            layoutKey={lKey}
            design={design}
            hidden={hidden}
            className="flex flex-col gap-[var(--preset-gap,0.625rem)]"
            sections={[
              {
                id: "header",
                label: "Photo and name",
                node: <Header p={profile} dense={dense} />,
              },
              {
                id: "mode",
                label: "Edit or preview",
                node: (
                  <ToggleGroup.Root
                    type="single"
                    value={mode}
                    onValueChange={(next) => next && setMode(next as Mode)}
                    aria-label="Edit or preview"
                    className="mx-auto flex gap-1 rounded-full border border-line bg-surface p-1"
                  >
                    {(["edit", "preview"] as const).map((m) => (
                      <ToggleGroup.Item
                        key={m}
                        value={m}
                        className="min-h-11 rounded-full px-5 type-sm capitalize data-[state=on]:bg-ink data-[state=on]:text-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        {m}
                      </ToggleGroup.Item>
                    ))}
                  </ToggleGroup.Root>
                ),
              },
              {
                id: "form",
                label: mode === "edit" ? "Profile form" : "Profile preview",
                node: (
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={mode}
                      initial={reduce ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
                      transition={t}
                    >
                      {mode === "edit" ? (
                        <EditForm p={profile} set={set} dense={dense} />
                      ) : (
                        <Preview p={profile} dense={dense} />
                      )}
                    </motion.div>
                  </AnimatePresence>
                ),
              },
              {
                id: "level",
                label: "Intent strength",
                node: (
                  <div className="grid gap-1">
                    <p className="type-sm text-muted">Intent strength</p>
                    <LevelControl thick={!dense} label="Intent strength (playground mock)" />
                  </div>
                ),
              },
              {
                id: "allocations",
                label: "Recent intent allocations",
                node: <RecentAllocations dense={dense} />,
              },
              {
                id: "save",
                label: "Save",
                node: (
                  <div className="grid gap-2.5">
                    <motion.button
                      type="button"
                      whileTap={reduce ? undefined : { scale: 0.98 }}
                      onClick={() => setSaved(true)}
                      className="min-h-12 rounded-full bg-gradient-to-r from-violet-700 to-violet-600 px-4 font-medium text-white shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                    >
                      Save
                    </motion.button>
                    <AnimatePresence>
                      {saved && (
                        <motion.p
                          role="status"
                          initial={reduce ? false : { opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          transition={t}
                          className="text-center type-sm text-muted"
                        >
                          Saved (mock: nothing was stored).
                        </motion.p>
                      )}
                    </AnimatePresence>
                  </div>
                ),
              },
            ]}
          />
        </motion.div>
      </AnimatePresence>
      <BottomBar active="You" />
    </div>
  );
}
