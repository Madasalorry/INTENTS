/**
 * Design Playground only — Landing page, Discovery style.
 *
 * A mock-data redesign of the signed-out Landing screen in the visual language of the Discovery,
 * You, Chat and Inbox playgrounds: a dark screen, a circular photo in a decorative ring, the app
 * name, the headline and line, and a gradient Start pill. Variation A stacks everything from the
 * bottom with a large ring and is the default; Variation B is a left-aligned, denser layout. Nothing
 * here signs anyone in, saves or fetches: Start only shows a mock note.
 *
 * Editable in the playground two ways: all the wording (app name, headline, line, Start, the
 * session-check line) goes through `T` / `useT`, so the sidebar's Copy and fonts panel edits it; and
 * the settings icon (which also switches A / B) has a Radix Switch that shows the "checking your
 * session" state in place of Start.
 *
 * Rules kept: no compatibility numbers (the ring is decorative, with no labels), no countdown or
 * "waiting" pressure, no wording of its own beyond the app's copy keys (the one mock note is
 * playground text). Reuses the Discovery pieces. Controls are Radix; transitions use `motion`.
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Switch } from "radix-ui";
import { useId, useState } from "react";
import { T } from "@/components/screens";
import { MOCK_PEOPLE } from "@/lib/playground/mock-data";
import { SEGMENTS, VariationMenu, type Variation } from "./DiscoveryPlayground";
import { arc, spring } from "./ring-geometry";
import { sectionKey } from "@/lib/playground/section-order";
import { DesignControls, SectionStack } from "./sections";

const CAPTION = "Design Playground only — Landing page, Discovery style";

/** The photo in a decorative ring: the same four segments, no labels and no numbers. */
function HeroRing({ size, thin }: { size: string; thin: boolean }) {
  const stroke = thin ? 7 : 15;
  return (
    <div className="relative aspect-square w-full" style={{ maxWidth: size }}>
      <svg viewBox="0 0 260 260" aria-hidden className="absolute inset-0 h-full w-full">
        <circle
          cx="130"
          cy="130"
          r="108"
          fill="none"
          stroke="var(--color-line, #313849)"
          strokeWidth={stroke}
          opacity=".45"
        />
        {SEGMENTS.map((s) => (
          <path
            key={s.id}
            d={arc(108, s.from, s.to, 1)}
            fill="none"
            stroke={s.colour}
            strokeWidth={stroke}
            strokeLinecap="round"
            style={{ filter: thin ? undefined : `drop-shadow(0 0 8px ${s.colour}99)` }}
          />
        ))}
      </svg>
      <img
        src={MOCK_PEOPLE[0].photos[0]}
        alt=""
        className="absolute inset-[16%] size-[68%] rounded-full border-[3px] border-bg object-cover"
      />
    </div>
  );
}

/** Start, or the session-check line. The Start pill uses the Discovery gradient. */
function StartArea({
  checking,
  onStart,
  note,
}: {
  checking: boolean;
  onStart: () => void;
  note: string;
}) {
  const reduce = useReducedMotion();
  return (
    <div className="mt-8 grid gap-3">
      <AnimatePresence mode="wait" initial={false}>
        {checking ? (
          <motion.p
            key="checking"
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={reduce ? { duration: 0 } : spring}
            className="text-muted"
          >
            <T k="landingChecking" />
          </motion.p>
        ) : (
          <motion.button
            key="start"
            type="button"
            onClick={onStart}
            whileTap={reduce ? undefined : { scale: 0.98 }}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={reduce ? { duration: 0 } : spring}
            className="inline-flex min-h-14 items-center justify-center rounded-full bg-gradient-to-r from-violet-700 to-violet-600 px-6 font-semibold text-white shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <T k="landingStart" />
          </motion.button>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {note && (
          <motion.p
            role="status"
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="type-sm text-muted"
          >
            {note}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

type Parts = { checking: boolean; onStart: () => void; note: string; design: boolean };

/** Variation A: a large ring above, then name, headline, line and Start, stacked from the bottom. */
function VariationA(props: Parts) {
  return (
    <SectionStack
      layoutKey={sectionKey("landing", "A")}
      design={props.design}
      className="flex flex-1 flex-col items-center justify-end text-center"
      sections={[
        { id: "ring", label: "Photo ring", node: <HeroRing size="15rem" thin={false} /> },
        {
          id: "name",
          label: "App name",
          node: (
            <p className="mt-8 font-display type-sm tracking-[0.2em] text-muted">
              <T k="appName" />
            </p>
          ),
        },
        {
          id: "headline",
          label: "Headline",
          node: (
            <h1 className="mt-3 font-display type-4xl leading-[1.05]">
              <T k="landingTitle" />
            </h1>
          ),
        },
        {
          id: "line",
          label: "Line",
          node: (
            <p className="mt-4 max-w-sm type-lg text-muted">
              <T k="landingBody" />
            </p>
          ),
        },
        {
          id: "start",
          label: "Start",
          node: (
            <div className="w-full">
              <StartArea checking={props.checking} onStart={props.onStart} note={props.note} />
            </div>
          ),
        },
      ]}
    />
  );
}

/** Variation B: left-aligned and denser: a small ring beside the name, then the same text. */
function VariationB(props: Parts) {
  return (
    <SectionStack
      layoutKey={sectionKey("landing", "B")}
      design={props.design}
      className="flex flex-1 flex-col justify-end"
      sections={[
        {
          id: "brand",
          label: "Ring and app name",
          node: (
            <div className="flex items-center gap-4">
              <div className="w-24 shrink-0">
                <HeroRing size="6rem" thin />
              </div>
              <p className="font-display type-sm tracking-[0.2em] text-muted">
                <T k="appName" />
              </p>
            </div>
          ),
        },
        {
          id: "headline",
          label: "Headline",
          node: (
            <h1 className="mt-5 font-display type-3xl leading-[1.05]">
              <T k="landingTitle" />
            </h1>
          ),
        },
        {
          id: "line",
          label: "Line",
          node: (
            <p className="mt-3 max-w-sm text-muted">
              <T k="landingBody" />
            </p>
          ),
        },
        {
          id: "start",
          label: "Start",
          node: <StartArea checking={props.checking} onStart={props.onStart} note={props.note} />,
        },
      ]}
    />
  );
}

export function LandingPlayground() {
  const reduce = useReducedMotion();
  const switchId = useId();
  const [variation, setVariation] = useState<Variation>("A");
  const [checking, setChecking] = useState(false);
  const [design, setDesign] = useState(false);
  const [note, setNote] = useState("");
  const props = {
    checking,
    design,
    note,
    onStart: () => setNote("Start (mock): this would open sign-in. Nothing was sent."),
  };
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-6 pb-12 pt-1 text-ink">
      <div className="flex justify-end">
        <VariationMenu variation={variation} onVariation={setVariation} caption={CAPTION}>
          <div className="flex items-center justify-between gap-3 border-t border-line pt-2">
            <label htmlFor={switchId} className="type-sm">
              Show the session-check state
            </label>
            <Switch.Root
              id={switchId}
              checked={checking}
              onCheckedChange={setChecking}
              className="relative h-8 w-[3.25rem] shrink-0 rounded-full border border-line bg-bg data-[state=checked]:border-accent data-[state=checked]:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Switch.Thumb className="block size-6 translate-x-[3px] rounded-full bg-muted transition-transform data-[state=checked]:translate-x-[23px] data-[state=checked]:bg-accent-ink motion-reduce:transition-none" />
            </Switch.Root>
          </div>
          <DesignControls
            layoutKey={sectionKey("landing", variation)}
            design={design}
            onDesign={setDesign}
          />
        </VariationMenu>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={variation}
          layout={!reduce}
          initial={reduce ? false : { opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
          transition={reduce ? { duration: 0 } : spring}
          className="flex flex-1 flex-col"
        >
          {variation === "A" ? <VariationA {...props} /> : <VariationB {...props} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
