/**
 * Design Playground only — Express interest sheet and Discover's empty state, Discovery style.
 *
 * A mock-data redesign of the sender's Express interest sheet (`ExpressInterest` in the live
 * `screens/profile.tsx`) and of Discover when no one new is left (`discoverEmpty`). The sheet keeps the
 * live contents and order (docs/12 "Express interest sheet", docs/15 A10): the title, what's left today,
 * the three levels with their costs, Send interest (only after a level is picked) and Not now, which
 * closes without sending. Costs appear only here, the sender's own view; nothing nudges a higher level
 * (no default pick, no highlight, no countdown). Variation A is a bottom sheet over the card; Variation B
 * opens the choices in place under the card.
 *
 * Settings (Radix): how many tokens are left (to edit the "{n} tokens left today" wording), and a Switch
 * for the empty state. Nothing is sent or spent: choosing only shows a mock note. All wording goes
 * through `T` / `useT` with the live copy keys, so the Copy and fonts panel edits it. Transitions use
 * `motion`, with reduced motion honoured.
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Switch, ToggleGroup } from "radix-ui";
import { useId, useState } from "react";
import { IconSlot, T, useT } from "@/components/screens";
import type { CopyKey } from "@/lib/copy";
import { MOCK_PEOPLE } from "@/lib/playground/mock-data";
import { sectionKey } from "@/lib/playground/section-order";
import { CARD_CLASS, SEGMENTS, VariationMenu, type Variation } from "./DiscoveryPlayground";
import { arc, spring } from "./ring-geometry";
import { DesignControls, SectionStack } from "./sections";

const CAPTION =
  "Design Playground only — Express interest sheet and empty Discover, Discovery style";
const PILL =
  "inline-flex min-h-12 w-full items-center justify-center rounded-full bg-gradient-to-r from-violet-700 to-violet-600 px-6 font-semibold text-white shadow-lg disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const GHOST =
  "inline-flex min-h-12 w-full items-center justify-center rounded-full border border-line px-5 type-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const CHIP =
  "min-h-11 rounded-full border border-line px-3 type-sm data-[state=on]:border-transparent data-[state=on]:bg-ink data-[state=on]:text-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const SWITCH =
  "relative h-8 w-[3.25rem] shrink-0 rounded-full border border-line bg-bg data-[state=checked]:border-accent data-[state=checked]:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const THUMB =
  "block size-6 translate-x-[3px] rounded-full bg-muted transition-transform data-[state=checked]:translate-x-[23px] data-[state=checked]:bg-accent-ink motion-reduce:transition-none";

type Level = "standard" | "high" | "strong";
const LEVELS: { id: Level; label: CopyKey; cost: CopyKey }[] = [
  { id: "standard", label: "levelStandard", cost: "costStandard" },
  { id: "high", label: "levelHigh", cost: "costHigh" },
  { id: "strong", label: "levelStrong", cost: "costStrong" },
];
const BALANCES = ["10", "6", "1"];

/** Circular photo inside the four-segment decorative ring. No labels or numbers (docs/15 A8). */
function PersonRing({ photo, size, glow }: { photo: string; size: string; glow: boolean }) {
  const id = useId().replace(/:/g, "");
  return (
    <div className="relative aspect-square shrink-0" style={{ width: size }}>
      <svg viewBox="0 0 260 260" aria-hidden className="absolute inset-0 h-full w-full">
        <defs>
          {SEGMENTS.map((s) => (
            <radialGradient key={`g-${s.id}`} id={`${id}-g-${s.id}`}>
              <stop offset="0%" stopColor={s.gradient.from} />
              <stop offset="100%" stopColor={s.gradient.to} />
            </radialGradient>
          ))}
        </defs>
        <circle
          cx="130"
          cy="130"
          r="108"
          fill="none"
          stroke="var(--color-line, #313849)"
          strokeWidth="14"
          opacity=".5"
        />
        {SEGMENTS.map((s) => (
          <path
            key={s.id}
            d={arc(108, s.from, s.to, 1)}
            fill="none"
            stroke={`url(#${id}-g-${s.id})`}
            strokeWidth="14"
            strokeLinecap="round"
            style={glow ? { filter: `drop-shadow(0 0 8px ${s.colour}99)` } : undefined}
          />
        ))}
      </svg>
      <img
        src={photo}
        alt=""
        className="absolute inset-[14%] size-[72%] rounded-full object-cover"
      />
    </div>
  );
}

export function ExpressPlayground() {
  const reduce = useReducedMotion();
  const t = useT();
  const emptyId = useId();
  const titleId = useId();
  const [variation, setVariation] = useState<Variation>("A");
  const [balance, setBalance] = useState("10");
  const [empty, setEmpty] = useState(false);
  const [open, setOpen] = useState(false);
  const [level, setLevel] = useState<Level | null>(null);
  const [design, setDesign] = useState(false);
  const [note, setNote] = useState("");
  const dense = variation === "B";
  const move = reduce ? { duration: 0 } : spring;
  const person = MOCK_PEOPLE[0];

  const openSheet = () => {
    setLevel(null);
    setNote("");
    setOpen(true);
  };

  const choices = (
    <div className="grid gap-2" role="group" aria-labelledby={titleId}>
      <div>
        <h2 id={titleId} className="font-semibold">
          <T k="expressInterest" />
        </h2>
        <p className="type-sm text-muted">
          <T k="tokensLeftToday" vars={{ n: Number(balance) }} />
        </p>
      </div>
      {LEVELS.map((item) => (
        <button
          key={item.id}
          type="button"
          aria-pressed={level === item.id}
          onClick={() => setLevel(item.id)}
          className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-line bg-bg px-3 text-left aria-pressed:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span className="inline-flex items-center gap-2">
            <IconSlot slot="like" />
            <T k={item.label} />
          </span>
          <span className="type-sm text-muted">
            <T k={item.cost} />
          </span>
        </button>
      ))}
      <button
        type="button"
        disabled={!level}
        className={PILL}
        onClick={() => {
          setOpen(false);
          setNote("Mock only: nothing was sent and no tokens were used.");
        }}
      >
        <T k="sendInterest" />
      </button>
      <button type="button" className={GHOST} onClick={() => setOpen(false)}>
        <T k="notNow" />
      </button>
    </div>
  );

  const card = (
    <section
      className={`${CARD_CLASS} flex flex-col items-center gap-3 ${dense ? "p-3.5" : "p-5"}`}
    >
      <PersonRing photo={person.photos[0]} size={dense ? "7rem" : "10rem"} glow={!dense} />
      <div className="grid gap-1 text-center">
        <p className="font-display type-2xl">
          {person.name}, {person.age}
        </p>
        <p className="type-sm text-muted">{person.city}</p>
      </div>
      {!(dense && open) && (
        <button type="button" className={PILL} onClick={openSheet}>
          <T k="expressInterest" />
        </button>
      )}
      <AnimatePresence initial={false}>
        {dense && open && (
          <motion.div
            initial={reduce ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={move}
            className="w-full overflow-hidden"
          >
            {choices}
          </motion.div>
        )}
      </AnimatePresence>
      {note && (
        <p role="status" className="type-sm text-muted">
          {note}
        </p>
      )}
    </section>
  );

  const emptyState = (
    <section className={`${CARD_CLASS} grid place-items-center gap-2 p-8 text-center`}>
      <span aria-hidden className="size-12 rounded-full border-2 border-dashed border-line" />
      <p className="font-display type-2xl">
        <T k="discoverEmpty" />
      </p>
    </section>
  );

  return (
    <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-[var(--page-padding,1rem)] pb-6 pt-1 text-ink">
      <div className="flex items-center justify-end">
        <VariationMenu variation={variation} onVariation={setVariation} caption={CAPTION}>
          <div className="grid gap-2 border-t border-line pt-2">
            <p className="type-sm">Tokens left today</p>
            <ToggleGroup.Root
              type="single"
              value={balance}
              onValueChange={(v) => v && setBalance(v)}
              aria-label="Tokens left today"
              className="flex gap-2"
            >
              {BALANCES.map((b) => (
                <ToggleGroup.Item key={b} value={b} className={CHIP}>
                  {b}
                </ToggleGroup.Item>
              ))}
            </ToggleGroup.Root>
            <div className="flex items-center justify-between gap-3">
              <label htmlFor={emptyId} className="type-sm">
                Show the empty state
              </label>
              <Switch.Root
                id={emptyId}
                checked={empty}
                onCheckedChange={setEmpty}
                className={SWITCH}
              >
                <Switch.Thumb className={THUMB} />
              </Switch.Root>
            </div>
          </div>
          <DesignControls
            layoutKey={sectionKey("express", variation)}
            design={design}
            onDesign={setDesign}
          />
        </VariationMenu>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${variation}-${empty}`}
          initial={reduce ? false : { opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
          transition={move}
          className="flex flex-1 flex-col"
        >
          <SectionStack
            layoutKey={sectionKey("express", dense ? "B" : "A")}
            design={design}
            className="flex flex-col gap-3"
            sections={[
              {
                id: "main",
                label: empty ? "Empty state" : "Profile card",
                node: empty ? emptyState : card,
              },
            ]}
          />
        </motion.div>
      </AnimatePresence>
      <AnimatePresence>
        {!dense && open && !empty && (
          <motion.div
            className="absolute inset-0 z-10 flex items-end bg-black/50"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(e) => e.target === e.currentTarget && setOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={t("expressInterest")}
              initial={reduce ? false : { y: "100%" }}
              animate={{ y: 0 }}
              exit={reduce ? { opacity: 0 } : { y: "100%" }}
              transition={move}
              onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
              className="w-full rounded-t-3xl border border-line bg-surface p-4 pb-[calc(1rem+var(--ui-safe-bottom,0px))]"
            >
              <span aria-hidden className="mx-auto mb-3 block h-1 w-10 rounded-full bg-line" />
              {choices}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
