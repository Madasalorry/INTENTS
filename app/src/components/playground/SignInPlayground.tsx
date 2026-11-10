/**
 * Design Playground only — Sign-in pages, Discovery style.
 *
 * A mock-data redesign of the three sign-in pages (`/login`, `/forgot-password`, `/reset-password`) in
 * the visual language of the other redesigns: dark rounded cards, the decorative ring, gradient pills.
 * A Radix ToggleGroup in the settings picks the page (Sign in, Create account, Forgot password, New
 * password); a Switch shows that page's message (the error, or the "sent" / "done" line) so its wording
 * can be edited. Variation A is a roomy page with the ring; Variation B is one compact card.
 *
 * Nothing here signs in, sends mail or fetches: the buttons only show a mock note. All the wording goes
 * through `T` / `useT` with the live pages' own copy keys, so the Copy and fonts panel edits it. Rules
 * kept: no compatibility numbers (the ring is decorative), no new wording beyond the app's copy keys
 * (the mock notes and settings labels are playground text). Controls are Radix; transitions use `motion`.
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Switch, ToggleGroup } from "radix-ui";
import { useId, useState } from "react";
import { T, useT } from "@/components/screens";
import type { CopyKey } from "@/lib/copy";
import { MOCK_YOU } from "@/lib/playground/mock-data";
import { sectionKey } from "@/lib/playground/section-order";
import { CARD_CLASS, SEGMENTS, VariationMenu, type Variation } from "./DiscoveryPlayground";
import { arc, spring } from "./ring-geometry";
import { DesignControls, SectionStack } from "./sections";

const CAPTION = "Design Playground only — Sign-in pages, Discovery style";
const FIELD =
  "min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const LABEL = "grid gap-1 type-sm text-muted";
const CHIP =
  "min-h-11 rounded-full border border-line px-3 type-sm data-[state=on]:border-transparent data-[state=on]:bg-ink data-[state=on]:text-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const PILL =
  "inline-flex min-h-12 w-full items-center justify-center rounded-full bg-gradient-to-r from-violet-700 to-violet-600 px-6 font-semibold text-white shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const LINK =
  "inline-flex min-h-11 items-center type-sm text-muted underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

type Page = "signin" | "create" | "forgot" | "reset";
const PAGES: { id: Page; label: string }[] = [
  { id: "signin", label: "Sign in" },
  { id: "create", label: "Create account" },
  { id: "forgot", label: "Forgot password" },
  { id: "reset", label: "New password" },
];

/** Per page: the title and line, the fields, the button, and the message the Switch shows. */
const SPEC: Record<
  Page,
  {
    title: CopyKey;
    body: CopyKey;
    fields: CopyKey[];
    submit: CopyKey;
    message: CopyKey;
    alert: boolean;
  }
> = {
  signin: {
    title: "loginTitle",
    body: "loginBody",
    fields: ["loginEmail", "loginPassword"],
    submit: "loginSignIn",
    message: "loginFailed",
    alert: true,
  },
  create: {
    title: "loginTitle",
    body: "loginBody",
    fields: ["loginName", "loginEmail", "loginPassword"],
    submit: "loginCreate",
    message: "loginCheckEmail",
    alert: false,
  },
  forgot: {
    title: "forgotTitle",
    body: "forgotBody",
    fields: ["loginEmail"],
    submit: "forgotSend",
    message: "forgotSent",
    alert: false,
  },
  reset: {
    title: "resetTitle",
    body: "loginBody",
    fields: ["resetNewPassword"],
    submit: "resetSave",
    message: "resetDone",
    alert: false,
  },
};

/** The photo in a decorative ring: the same four segments, no labels and no numbers. */
function Ring({ size }: { size: string }) {
  return (
    <div className="relative mx-auto aspect-square w-full" style={{ maxWidth: size }}>
      <svg viewBox="0 0 260 260" aria-hidden className="absolute inset-0 h-full w-full">
        <circle
          cx="130"
          cy="130"
          r="108"
          fill="none"
          stroke="var(--color-line, #313849)"
          strokeWidth={10}
          opacity=".45"
        />
        {SEGMENTS.map((s) => (
          <path
            key={s.id}
            d={arc(108, s.from, s.to, 1)}
            fill="none"
            stroke={s.colour}
            strokeWidth={10}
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

export function SignInPlayground() {
  const reduce = useReducedMotion();
  const switchId = useId();
  const t = useT();
  const [variation, setVariation] = useState<Variation>("A");
  const [page, setPage] = useState<Page>("signin");
  const [showMessage, setShowMessage] = useState(false);
  const [design, setDesign] = useState(false);
  const [note, setNote] = useState("");
  const dense = variation === "B";
  const spec = SPEC[page];
  const move = reduce ? { duration: 0 } : spring;
  const go = (next: Page) => {
    setPage(next);
    setNote("");
  };

  const heading = (
    <div className={dense ? "" : "text-center"}>
      <p className="type-xs uppercase tracking-[0.2em] text-muted">
        <T k="appName" />
      </p>
      <h1 className={`font-display leading-tight ${dense ? "mt-1 type-2xl" : "mt-2 type-4xl"}`}>
        <T k={spec.title} />
      </h1>
      {page !== "reset" && (
        <p className={`text-muted ${dense ? "mt-1 type-sm" : "mt-3"}`}>
          <T k={spec.body} />
        </p>
      )}
    </div>
  );

  const form = (
    <section className={`${CARD_CLASS} grid ${dense ? "gap-2.5 p-3" : "gap-3 p-4"}`}>
      {spec.fields.map((key) => (
        <label key={key} className={LABEL}>
          <T k={key} />
          <input
            className={FIELD}
            type={/Password/.test(key) ? "password" : key === "loginEmail" ? "email" : "text"}
            autoComplete="off"
          />
        </label>
      ))}
      <AnimatePresence initial={false}>
        {showMessage && (
          <motion.p
            role={spec.alert ? "alert" : "status"}
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={move}
            className={`type-sm ${spec.alert ? "text-accent" : "text-muted"}`}
          >
            <T k={spec.message} />
          </motion.p>
        )}
      </AnimatePresence>
      <button
        type="button"
        className={PILL}
        onClick={() => setNote("Mock only: nothing was sent and no one was signed in.")}
      >
        <T k={spec.submit} />
      </button>
      {note && (
        <p role="status" className="type-sm text-muted">
          {note}
        </p>
      )}
    </section>
  );

  const links = (
    <nav
      className={`grid ${dense ? "gap-0" : "justify-items-center gap-1"}`}
      aria-label={t("loginSignIn")}
    >
      {page === "signin" && (
        <>
          <button type="button" className={LINK} onClick={() => go("forgot")}>
            <T k="loginForgot" />
          </button>
          <button type="button" className={LINK} onClick={() => go("create")}>
            <T k="loginSwitchToCreate" />
          </button>
        </>
      )}
      {page === "create" && (
        <button type="button" className={LINK} onClick={() => go("signin")}>
          <T k="loginSwitchToSignIn" />
        </button>
      )}
      {(page === "forgot" || page === "reset") && (
        <button type="button" className={LINK} onClick={() => go("signin")}>
          <T k="backToSignIn" />
        </button>
      )}
    </nav>
  );

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-[var(--page-padding,1rem)] pb-6 pt-1 text-ink">
      <div className="flex items-center justify-end">
        <VariationMenu variation={variation} onVariation={setVariation} caption={CAPTION}>
          <div className="grid gap-2 border-t border-line pt-2">
            <p className="type-sm">Page</p>
            <ToggleGroup.Root
              type="single"
              value={page}
              onValueChange={(v) => v && go(v as Page)}
              aria-label="Page"
              className="flex flex-wrap gap-2"
            >
              {PAGES.map((p) => (
                <ToggleGroup.Item key={p.id} value={p.id} className={CHIP}>
                  {p.label}
                </ToggleGroup.Item>
              ))}
            </ToggleGroup.Root>
            <div className="flex items-center justify-between gap-3">
              <label htmlFor={switchId} className="type-sm">
                Show the page's message
              </label>
              <Switch.Root
                id={switchId}
                checked={showMessage}
                onCheckedChange={setShowMessage}
                className="relative h-8 w-[3.25rem] shrink-0 rounded-full border border-line bg-bg data-[state=checked]:border-accent data-[state=checked]:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <Switch.Thumb className="block size-6 translate-x-[3px] rounded-full bg-muted transition-transform data-[state=checked]:translate-x-[23px] data-[state=checked]:bg-accent-ink motion-reduce:transition-none" />
              </Switch.Root>
            </div>
          </div>
          <DesignControls
            layoutKey={sectionKey("signin", variation)}
            design={design}
            onDesign={setDesign}
          />
        </VariationMenu>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${variation}-${page}`}
          initial={reduce ? false : { opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
          transition={move}
          className="flex flex-1 flex-col"
        >
          {dense ? (
            <SectionStack
              layoutKey={sectionKey("signin", "B")}
              design={design}
              className="flex flex-col gap-2"
              sections={[
                { id: "heading", label: "Title and line", node: heading },
                { id: "form", label: "Form and button", node: form },
                { id: "links", label: "Links", node: links },
              ]}
            />
          ) : (
            <SectionStack
              layoutKey={sectionKey("signin", "A")}
              design={design}
              className="flex flex-1 flex-col gap-4"
              sections={[
                { id: "ring", label: "Ring", node: <Ring size="7rem" /> },
                { id: "heading", label: "Title and line", node: heading },
                { id: "form", label: "Form and button", node: form },
                { id: "links", label: "Links", node: links },
              ]}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
