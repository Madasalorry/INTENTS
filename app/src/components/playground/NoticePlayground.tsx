/**
 * Design Playground only — Privacy notice page, Discovery style.
 *
 * A mock-data redesign of the notice screen everyone passes once (`NoticeView`), in the visual language
 * of the other redesigns. Only the LOOK is redesigned: the text is the live placeholder (`noticeTitle`,
 * `noticePlaceholderNote`, `noticeBody`, `noticeAgree`, `noticeWorking`, `noticeError`), and no privacy
 * or terms wording is written here (CLAUDE.md RETENTION-01 / FINAL-LEGAL-01: it comes from the owner).
 * Variation A puts the text in a scrolling card with the agree pill fixed below it; Variation B is one
 * compact card. Two Radix Switches in the settings show the saving state and the error, so their wording
 * can be edited. Agreeing only shows a mock note: nothing is recorded.
 *
 * Controls are Radix; transitions use `motion`, with reduced motion honoured.
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Switch } from "radix-ui";
import { useId, useState } from "react";
import { T } from "@/components/screens";
import { sectionKey } from "@/lib/playground/section-order";
import { CARD_CLASS, VariationMenu, type Variation } from "./DiscoveryPlayground";
import { spring } from "./ring-geometry";
import { DesignControls, SectionStack } from "./sections";

const CAPTION = "Design Playground only — Privacy notice page, Discovery style";
const PILL =
  "inline-flex min-h-12 w-full items-center justify-center rounded-full bg-gradient-to-r from-violet-700 to-violet-600 px-6 font-semibold text-white shadow-lg disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const SWITCH =
  "relative h-8 w-[3.25rem] shrink-0 rounded-full border border-line bg-bg data-[state=checked]:border-accent data-[state=checked]:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const THUMB =
  "block size-6 translate-x-[3px] rounded-full bg-muted transition-transform data-[state=checked]:translate-x-[23px] data-[state=checked]:bg-accent-ink motion-reduce:transition-none";

export function NoticePlayground() {
  const reduce = useReducedMotion();
  const busyId = useId();
  const errorId = useId();
  const [variation, setVariation] = useState<Variation>("A");
  const [busy, setBusy] = useState(false);
  const [showError, setShowError] = useState(false);
  const [design, setDesign] = useState(false);
  const [note, setNote] = useState("");
  const dense = variation === "B";
  const move = reduce ? { duration: 0 } : spring;

  const heading = (
    <div>
      <h1 className={`font-display leading-tight ${dense ? "type-2xl" : "type-4xl"}`}>
        <T k="noticeTitle" />
      </h1>
      <p
        className={`mt-2 inline-flex rounded-full border border-line px-3 py-1 type-xs text-muted`}
      >
        <T k="noticePlaceholderNote" />
      </p>
    </div>
  );

  const body = (
    <section
      className={`${CARD_CLASS} ${dense ? "p-3 type-sm" : "max-h-[22rem] overflow-y-auto p-4"} leading-relaxed`}
      tabIndex={dense ? undefined : 0}
      aria-label="Notice text"
    >
      <p>
        <T k="noticeBody" />
      </p>
    </section>
  );

  const agree = (
    <div className="grid gap-2">
      <AnimatePresence initial={false}>
        {showError && (
          <motion.p
            role="alert"
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={move}
            className="type-sm text-accent"
          >
            <T k="noticeError" />
          </motion.p>
        )}
      </AnimatePresence>
      <button
        type="button"
        disabled={busy}
        className={PILL}
        onClick={() => setNote("Mock only: no agreement was recorded.")}
      >
        <T k={busy ? "noticeWorking" : "noticeAgree"} />
      </button>
      {note && (
        <p role="status" className="type-sm text-muted">
          {note}
        </p>
      )}
    </div>
  );

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-[var(--page-padding,1rem)] pb-6 pt-1 text-ink">
      <div className="flex items-center justify-end">
        <VariationMenu variation={variation} onVariation={setVariation} caption={CAPTION}>
          <div className="grid gap-2 border-t border-line pt-2">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor={busyId} className="type-sm">
                Show the saving state
              </label>
              <Switch.Root id={busyId} checked={busy} onCheckedChange={setBusy} className={SWITCH}>
                <Switch.Thumb className={THUMB} />
              </Switch.Root>
            </div>
            <div className="flex items-center justify-between gap-3">
              <label htmlFor={errorId} className="type-sm">
                Show the error message
              </label>
              <Switch.Root
                id={errorId}
                checked={showError}
                onCheckedChange={setShowError}
                className={SWITCH}
              >
                <Switch.Thumb className={THUMB} />
              </Switch.Root>
            </div>
          </div>
          <DesignControls
            layoutKey={sectionKey("notice", variation)}
            design={design}
            onDesign={setDesign}
          />
        </VariationMenu>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={variation}
          initial={reduce ? false : { opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
          transition={move}
          className="flex flex-1 flex-col"
        >
          {dense ? (
            <SectionStack
              layoutKey={sectionKey("notice", "B")}
              design={design}
              className="flex flex-col gap-2"
              sections={[
                { id: "heading", label: "Title and placeholder note", node: heading },
                { id: "body", label: "Notice text", node: body },
                { id: "agree", label: "Agree button", node: agree },
              ]}
            />
          ) : (
            <SectionStack
              layoutKey={sectionKey("notice", "A")}
              design={design}
              className="flex flex-1 flex-col gap-4"
              sections={[
                { id: "heading", label: "Title and placeholder note", node: heading },
                { id: "body", label: "Notice text", node: body },
                {
                  id: "agree",
                  label: "Agree button",
                  node: <div className="mt-auto">{agree}</div>,
                },
              ]}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
