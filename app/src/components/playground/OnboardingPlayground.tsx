/**
 * Design Playground only — Onboarding page, Discovery style.
 *
 * A mock-data redesign of the profile-setup (Onboarding) screen in the visual language of the
 * Discovery, You, Chat, Inbox and Landing playgrounds: dark rounded cards, a circular photo in a
 * decorative ring, gradient pills and Radix toggle chips. Variation A walks through three steps
 * (about you, what you are looking for, review) and is the default; Variation B is the same form on
 * one denser page. Nothing here saves, signs in or fetches: Start browsing only shows a mock note.
 *
 * Editable in the playground two ways: all the wording (title, line, field labels, the error, the
 * buttons) goes through `T` / `useT` with the live Onboarding's own copy keys, so the sidebar's Copy
 * and fonts panel edits it; and the form itself is live in this component, with a Radix Switch in the
 * settings (which also switch A / B) that shows the error message so its wording can be edited.
 *
 * The fields, the intent options and their labels, and the gender options are the app's own (read-only
 * constants); the "Looking for" labels stay as they are. Rules kept: no compatibility numbers (the ring
 * is decorative), no pressure wording, no new wording of its own beyond the app's copy keys (the mock
 * notes are playground text). Reuses the Discovery pieces. Controls are Radix; transitions use `motion`.
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Switch, ToggleGroup } from "radix-ui";
import { useId, useState } from "react";
import { GENDER_LABEL, T, useT } from "@/components/screens";
import { GENDERS, INTENTS, INTENT_LABELS } from "@/lib/intents-profile";
import { MOCK_YOU } from "@/lib/playground/mock-data";
import { CARD_CLASS, SEGMENTS, VariationMenu, type Variation } from "./DiscoveryPlayground";
import { arc, spring } from "./ring-geometry";
import { sectionKey } from "@/lib/playground/section-order";
import { DesignControls, SectionStack } from "./sections";

const CAPTION = "Design Playground only — Onboarding page, Discovery style";
const FIELD =
  "min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const LABEL = "grid gap-1 type-sm text-muted";
const CHIP =
  "min-h-11 rounded-full border border-line px-3 type-sm data-[state=on]:border-transparent data-[state=on]:bg-ink data-[state=on]:text-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const PILL =
  "inline-flex min-h-12 items-center justify-center rounded-full bg-gradient-to-r from-violet-700 to-violet-600 px-6 font-semibold text-white shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const GHOST =
  "inline-flex min-h-12 items-center justify-center rounded-full border border-line px-5 type-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

type Form = { name: string; age: string; city: string; gender: string; intent: string };
type Step = 0 | 1 | 2;

/** The photo in a decorative ring: the same four segments, no labels and no numbers. */
function Ring({ size, thin }: { size: string; thin: boolean }) {
  const stroke = thin ? 7 : 14;
  return (
    <div className="relative mx-auto aspect-square w-full" style={{ maxWidth: size }}>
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
          />
        ))}
      </svg>
      <img
        src={MOCK_YOU.photos[0]}
        alt=""
        className="absolute inset-[16%] size-[68%] rounded-full border-[3px] border-bg object-cover"
      />
    </div>
  );
}

function Intro({ compact }: { compact: boolean }) {
  return (
    <div>
      <h1 className={`font-display leading-tight ${compact ? "type-2xl" : "type-4xl"}`}>
        <T k="onboardingTitle" />
      </h1>
      <p className={`text-muted ${compact ? "mt-1 type-sm" : "mt-3"}`}>
        <T k="onboardingBody" />
      </p>
    </div>
  );
}

function About({
  f,
  set,
  dense,
}: {
  f: Form;
  set: (patch: Partial<Form>) => void;
  dense: boolean;
}) {
  const t = useT();
  return (
    <section className={`${CARD_CLASS} grid ${dense ? "gap-2.5 p-3" : "gap-3 p-3.5"}`}>
      <div className={dense ? "grid grid-cols-[1fr_5.5rem] gap-2" : "grid gap-3"}>
        <label className={LABEL}>
          <T k="fieldName" />
          <input className={FIELD} value={f.name} onChange={(e) => set({ name: e.target.value })} />
        </label>
        <label className={LABEL}>
          <T k="fieldAge" />
          <input
            className={FIELD}
            inputMode="numeric"
            value={f.age}
            onChange={(e) => set({ age: e.target.value.replace(/\D/g, "").slice(0, 2) })}
          />
        </label>
      </div>
      <label className={LABEL}>
        <T k="fieldCity" />
        <input className={FIELD} value={f.city} onChange={(e) => set({ city: e.target.value })} />
      </label>
      <div className="grid gap-1">
        <p className="type-sm text-muted">
          <T k="fieldGender" />
        </p>
        <ToggleGroup.Root
          type="single"
          value={f.gender}
          onValueChange={(gender) => set({ gender })}
          aria-label={t("fieldGender")}
          className="flex flex-wrap gap-2"
        >
          {GENDERS.map((g) => (
            <ToggleGroup.Item key={g} value={g} className={CHIP}>
              {t(GENDER_LABEL[g])}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      </div>
    </section>
  );
}

function Looking({ f, set }: { f: Form; set: (patch: Partial<Form>) => void }) {
  const t = useT();
  return (
    <section className={`${CARD_CLASS} grid gap-2 p-3.5`}>
      <p className="font-semibold">
        <T k="fieldIntent" />
      </p>
      <ToggleGroup.Root
        type="single"
        value={f.intent}
        onValueChange={(intent) => intent && set({ intent })}
        aria-label={t("fieldIntent")}
        className="flex flex-wrap gap-2"
      >
        {INTENTS.map((value) => (
          <ToggleGroup.Item key={value} value={value} className={CHIP}>
            {INTENT_LABELS[value]}
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
    </section>
  );
}

function Review({ f }: { f: Form }) {
  const t = useT();
  return (
    <section className={`${CARD_CLASS} grid justify-items-center gap-1 p-4 text-center`}>
      <Ring size="8rem" thin={false} />
      <h2 className="mt-2 font-sans text-[1.6rem] font-medium leading-tight">
        {f.name || "—"}
        {f.age ? `, ${f.age}` : ""}
      </h2>
      <p className="text-muted">{f.city || "—"}</p>
      <p className="mt-2 type-sm text-muted">
        <T k="fieldIntent" />
      </p>
      <p>{INTENT_LABELS[f.intent]}</p>
      {f.gender && (
        <p className="type-sm text-muted">
          {t("fieldGender")}: {t(GENDER_LABEL[f.gender])}
        </p>
      )}
    </section>
  );
}

export function OnboardingPlayground() {
  const reduce = useReducedMotion();
  const switchId = useId();
  const [variation, setVariation] = useState<Variation>("A");
  const [step, setStep] = useState<Step>(0);
  const [dir, setDir] = useState(1);
  const [f, setF] = useState<Form>({ name: "", age: "", city: "", gender: "", intent: "dating" });
  const [showError, setShowError] = useState(false);
  const [design, setDesign] = useState(false);
  const [tried, setTried] = useState(false);
  const [note, setNote] = useState("");
  const set = (patch: Partial<Form>) => {
    setF((cur) => ({ ...cur, ...patch }));
    setNote("");
  };
  const valid = f.name.trim() !== "" && f.city.trim() !== "" && Number(f.age) >= 18;
  const error = showError || (tried && !valid);
  const submit = () => {
    setTried(true);
    if (valid) setNote("Profile saved (mock): the app would open Discover. Nothing was stored.");
    else setNote("");
  };
  const go = (to: Step) => {
    setDir(to > step ? 1 : -1);
    setStep(to);
  };
  const dense = variation === "B";
  const t = reduce ? { duration: 0 } : spring;
  const errorLine = (
    <AnimatePresence initial={false}>
      {error && (
        <motion.p
          role="alert"
          initial={reduce ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={t}
          className="type-sm text-accent"
        >
          <T k="onboardingError" />
        </motion.p>
      )}
    </AnimatePresence>
  );
  const noteLine = (
    <AnimatePresence initial={false}>
      {note && (
        <motion.p
          role="status"
          initial={reduce ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={t}
          className="type-sm text-muted"
        >
          {note}
        </motion.p>
      )}
    </AnimatePresence>
  );
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-[var(--page-padding,1rem)] pb-6 pt-1 text-ink">
      <div className="flex items-center justify-between">
        <div className="w-14">{!dense && <Ring size="3.5rem" thin />}</div>
        <VariationMenu variation={variation} onVariation={setVariation} caption={CAPTION}>
          <div className="grid gap-2 border-t border-line pt-2">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor={switchId} className="type-sm">
                Show the error message
              </label>
              <Switch.Root
                id={switchId}
                checked={showError}
                onCheckedChange={setShowError}
                className="relative h-8 w-[3.25rem] shrink-0 rounded-full border border-line bg-bg data-[state=checked]:border-accent data-[state=checked]:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <Switch.Thumb className="block size-6 translate-x-[3px] rounded-full bg-muted transition-transform data-[state=checked]:translate-x-[23px] data-[state=checked]:bg-accent-ink motion-reduce:transition-none" />
              </Switch.Root>
            </div>
            <button
              type="button"
              onClick={() => {
                setF({ name: "", age: "", city: "", gender: "", intent: "dating" });
                setStep(0);
                setTried(false);
                setNote("");
              }}
              className="min-h-11 rounded-full border border-line px-4 type-sm text-ink"
            >
              Clear the form
            </button>
          </div>
          <DesignControls
            layoutKey={sectionKey("onboarding", variation)}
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
          transition={t}
          className={`flex flex-1 flex-col ${dense ? "gap-2" : "gap-3"}`}
        >
          {dense ? (
            <SectionStack
              layoutKey={sectionKey("onboarding", "B")}
              design={design}
              className="flex flex-col gap-2"
              sections={[
                { id: "intro", label: "Intro", node: <Intro compact /> },
                { id: "about", label: "About you", node: <About f={f} set={set} dense /> },
                { id: "looking", label: "Looking for", node: <Looking f={f} set={set} /> },
                {
                  id: "submit",
                  label: "Message and Start browsing",
                  node: (
                    <div className="grid gap-2">
                      {errorLine}
                      <button type="button" onClick={submit} className={PILL}>
                        <T k="onboardingSubmit" />
                      </button>
                      {noteLine}
                    </div>
                  ),
                },
              ]}
            />
          ) : (
            <SectionStack
              layoutKey={sectionKey("onboarding", "A")}
              design={design}
              className="flex flex-1 flex-col gap-3"
              sections={[
                { id: "intro", label: "Intro", node: <Intro compact={false} /> },
                {
                  id: "steps",
                  label: "The current step",
                  node: (
                    <div className="grid gap-3">
                      <AnimatePresence mode="wait" initial={false} custom={dir}>
                        <motion.div
                          key={step}
                          initial={reduce ? false : { opacity: 0, x: 24 * dir }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={reduce ? { opacity: 0 } : { opacity: 0, x: -24 * dir }}
                          transition={t}
                          className="grid gap-3"
                        >
                          {step === 0 && <About f={f} set={set} dense={false} />}
                          {step === 1 && <Looking f={f} set={set} />}
                          {step === 2 && <Review f={f} />}
                        </motion.div>
                      </AnimatePresence>
                      {errorLine}
                    </div>
                  ),
                },
                {
                  id: "nav",
                  label: "Back and Next",
                  node: (
                    <div className="mt-auto grid gap-3">
                      <div className="flex items-center justify-between gap-3">
                        {step > 0 ? (
                          <button
                            type="button"
                            onClick={() => go((step - 1) as Step)}
                            className={GHOST}
                          >
                            <T k="back" />
                          </button>
                        ) : (
                          <span />
                        )}
                        {step < 2 ? (
                          <button
                            type="button"
                            onClick={() => go((step + 1) as Step)}
                            className={`${PILL} flex-1`}
                          >
                            <T k="discoverNext" />
                          </button>
                        ) : (
                          <button type="button" onClick={submit} className={`${PILL} flex-1`}>
                            <T k="onboardingSubmit" />
                          </button>
                        )}
                      </div>
                      {noteLine}
                    </div>
                  ),
                },
              ]}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
