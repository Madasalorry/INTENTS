import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { INTENTS, INTENT_LABELS } from "@/lib/intents-profile";
import { Select } from "@/components/ui";
import { S } from "./style";
import { T } from "./copy-context";
import { useT } from "./copy-hooks";
import { IconSlot, type IconSlotId } from "./icon-slot";
import { Field, GenderSelect } from "./fields";

export type Tab = "discover" | "inbox" | "chat" | "you";
const TABS: Tab[] = ["discover", "inbox", "chat", "you"];

export const START_CLASS =
  "mt-10 inline-flex min-h-12 w-full items-center justify-center rounded-[var(--radius-full,9999px)] bg-accent px-6 font-semibold text-accent-ink";

/**
 * The Landing ring (redesign, owner 2026-11-10): purely decorative. Four equal accent segments, no
 * labels, no data and no motion (docs/16 allows `motion` on the Discover ring only).
 */
function LandingRing({ className = "mx-auto size-40" }: { className?: string }) {
  const arc = (from: number, to: number) => {
    const p = (d: number) => {
      const r = (d * Math.PI) / 180;
      return `${(130 + 88 * Math.sin(r)).toFixed(2)} ${(130 - 88 * Math.cos(r)).toFixed(2)}`;
    };
    return `M ${p(from)} A 88 88 0 0 1 ${p(to)}`;
  };
  return (
    <svg viewBox="0 0 260 260" aria-hidden className={className}>
      <circle cx="130" cy="130" r="88" fill="none" stroke="var(--color-line)" strokeWidth="14" opacity=".45" />
      {[0, 1, 2, 3].map((i) => (
        <path
          key={i}
          d={arc(-41 + i * 90, 41 + i * 90)}
          fill="none"
          stroke="var(--color-accent)"
          strokeOpacity={1 - i * 0.16}
          strokeWidth="14"
          strokeLinecap="round"
        />
      ))}
      <circle cx="130" cy="130" r="62" fill="var(--color-surface)" />
    </svg>
  );
}

/** The signed-out screen. `start` draws the Start control; the live app passes a router link. */
export function LandingView({
  checking,
  start,
  framed,
}: {
  checking: boolean;
  start?: (className: string, label: ReactNode) => ReactNode;
  framed?: boolean;
}) {
  const label = <T k="landingStart" />;
  return (
    <main
      className={`mx-auto flex w-full max-w-md flex-col justify-end px-6 pb-16 pt-20 text-center ${framed ? "flex-1" : "min-h-screen"}`}
    >
      <LandingRing />
      <p className="mt-8 font-display type-sm tracking-[0.2em] text-muted">
        <T k="appName" />
      </p>
      <h1 className="font-display type-5xl mt-4 leading-[1.05]">
        <T k="landingTitle" />
      </h1>
      <p className="mx-auto mt-5 max-w-sm type-lg text-muted">
        <T k="landingBody" />
      </p>
      {checking ? (
        <p className="mt-10 text-muted">
          <T k="landingChecking" />
        </p>
      ) : start ? (
        start(START_CLASS, label)
      ) : (
        <button type="button" className={START_CLASS}>
          {label}
        </button>
      )}
    </main>
  );
}

export type OnboardingForm = {
  displayName: string;
  age: number;
  city: string;
  intent: string;
  ageMin: number;
  ageMax: number;
  maxDistanceKm: number;
  gender: string;
};

export function OnboardingView({
  form,
  onChange,
  error,
  onSubmit,
}: {
  form: OnboardingForm;
  onChange: (form: OnboardingForm) => void;
  error?: string;
  onSubmit: () => void;
}) {
  const t = useT();
  return (
    <main className="mx-auto max-w-md px-6 py-10">
      {/* Redesign (owner 2026-11-10): the same decorative ring as Landing, small, then the form in a card. */}
      <LandingRing className="size-14" />
      <h1 className="mt-4 font-display type-4xl">
        <T k="onboardingTitle" />
      </h1>
      <p className="mt-4 text-muted">
        <T k="onboardingBody" />
      </p>
      <form
        className={`mt-6 space-y-3 ${S.cardPad}`}
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <Field label={t("fieldName")} value={form.displayName} onChange={(displayName) => onChange({ ...form, displayName })} />
        <label className="block type-sm text-muted">
          <T k="fieldAge" />
          <input
            type="number"
            min={18}
            value={form.age}
            onChange={(event) => onChange({ ...form, age: Number(event.target.value) })}
            className={S.input}
          />
        </label>
        <Field label={t("fieldCity")} value={form.city} onChange={(city) => onChange({ ...form, city })} />
        <GenderSelect value={form.gender} onChange={(gender) => onChange({ ...form, gender })} />
        <Select
          label={<T k="fieldIntent" />}
          value={form.intent}
          onChange={(intent) => onChange({ ...form, intent })}
          options={INTENTS.map((value) => ({ value, label: INTENT_LABELS[value] }))}
        />
        {error && <p className="type-sm text-accent">{error}</p>}
        <button type="submit" className={START_CLASS.replace("mt-10", "mt-4")}>
          <T k="onboardingSubmit" />
        </button>
      </form>
    </main>
  );
}

export type BrowseNavVariant = "text" | "quiet" | "icons";

/**
 * Previous / Next through the Discover list. `variant` (for use with SwipeBrowse; PR 1 demos it in
 * the playground only):
 * - "text" (default): the visible text buttons, unchanged.
 * - "quiet": the same buttons, visually hidden until one has keyboard focus (keyboard and
 *   screen-reader alternative to swiping, WCAG 2.5.1).
 * - "icons": 44 px chevron buttons for pointer users who cannot swipe (WCAG 2.5.1 / 2.5.7), named
 *   by the same copy keys.
 * The non-text variants keep focus at the ends (aria-disabled, not disabled) and announce the
 * position in a polite status region only after a move, never on first render; focus never moves.
 */
export function BrowseNav({
  index,
  total,
  onPrevious,
  onNext,
  variant = "text",
}: {
  index: number;
  total: number;
  onPrevious: () => void;
  onNext: () => void;
  variant?: BrowseNavVariant;
}) {
  const t = useT();
  // The index last moved to, set only when the index changes (not on first render).
  const [seen, setSeen] = useState(index);
  const [moved, setMoved] = useState<number | null>(null);
  if (seen !== index) {
    setSeen(index);
    setMoved(index);
  }

  if (variant === "text") {
    return (
      <nav className="flex items-center justify-between type-sm" aria-label={t("discoverBrowse")}>
        <button type="button" disabled={index === 0} className="min-h-11 px-3 disabled:opacity-40" onClick={onPrevious}>
          <T k="discoverPrevious" />
        </button>
        <span className="text-muted">
          <T k="discoverPosition" vars={{ n: index + 1, total }} />
        </span>
        <button type="button" disabled={index >= total - 1} className="min-h-11 px-3 disabled:opacity-40" onClick={onNext}>
          <T k="discoverNext" />
        </button>
      </nav>
    );
  }

  const atStart = index === 0;
  const atEnd = index >= total - 1;
  const status = (
    <span role="status" aria-live="polite" className="sr-only">
      {moved === null ? "" : t("discoverPosition", { n: moved + 1, total })}
    </span>
  );

  if (variant === "icons") {
    const icon =
      "inline-flex size-11 items-center justify-center rounded-[var(--radius-full,9999px)] border border-line aria-disabled:opacity-40";
    return (
      <nav className="flex items-center justify-between" aria-label={t("discoverBrowse")}>
        <button
          type="button"
          aria-label={t("discoverPrevious")}
          aria-disabled={atStart}
          className={icon}
          onClick={atStart ? undefined : onPrevious}
        >
          <ChevronLeft aria-hidden className="size-5" />
        </button>
        <span className="sr-only">
          <T k="discoverPosition" vars={{ n: index + 1, total }} />
        </span>
        {status}
        <button
          type="button"
          aria-label={t("discoverNext")}
          aria-disabled={atEnd}
          className={icon}
          onClick={atEnd ? undefined : onNext}
        >
          <ChevronRight aria-hidden className="size-5" />
        </button>
      </nav>
    );
  }

  return (
    <nav
      className="flex items-center justify-between type-sm sr-only focus-within:not-sr-only"
      aria-label={t("discoverBrowse")}
    >
      <button
        type="button"
        aria-disabled={atStart}
        className="min-h-11 px-3 aria-disabled:opacity-40"
        onClick={atStart ? undefined : onPrevious}
      >
        <T k="discoverPrevious" />
      </button>
      <span className="text-muted">
        <T k="discoverPosition" vars={{ n: index + 1, total }} />
      </span>
      {status}
      <button
        type="button"
        aria-disabled={atEnd}
        className="min-h-11 px-3 aria-disabled:opacity-40"
        onClick={atEnd ? undefined : onNext}
      >
        <T k="discoverNext" />
      </button>
    </nav>
  );
}

export type ShellNote = { id: string; text: string };

/** The signed-in frame: header, optional notices, the screen, and the tab bar. */
export function AppShell({
  name,
  balance,
  demo,
  notes,
  onDismissNote,
  tab,
  onTab,
  userSlot,
  framed,
  children,
}: {
  name: string;
  balance: number;
  demo?: boolean;
  notes: ShellNote[];
  onDismissNote: (id: string) => void;
  tab: Tab;
  onTab: (tab: Tab) => void;
  userSlot?: ReactNode;
  /** Inside the playground's phone frame, where the tab bar sticks to the frame, not the window. */
  framed?: boolean;
  children: ReactNode;
}) {
  return (
    <main
      className={
        framed
          ? "mx-auto flex w-full max-w-md flex-1 flex-col px-[var(--preset-pad,var(--page-padding,1.25rem))] pt-6"
          : "mx-auto min-h-screen max-w-md px-[var(--preset-pad,var(--page-padding,1.25rem))] pb-28 pt-6"
      }
    >
      {demo && (
        <p role="status" className="mb-4 rounded-[var(--radius-md,1rem)] border border-line px-4 py-2 type-xs text-muted">
          <span className="font-semibold tracking-[0.12em]">
            <T k="devModeLabel" />
          </span>{" "}
          <T k="devModeBody" />
        </p>
      )}
      <header className="mb-6 flex items-center justify-between">
        <div>
          <p className="font-display type-xs tracking-[0.18em] text-muted">
            <T k="appName" />
          </p>
          <p className="font-display type-2xl">{name}</p>
        </div>
        <div className="text-right">
          <p className="type-sm text-muted">
            <T k="tokensToday" vars={{ n: balance }} />
          </p>
          {userSlot}
        </div>
      </header>
      {notes.map((item) => (
        <p key={item.id} className={`mb-4 ${S.note}`}>
          {item.text}{" "}
          <button type="button" className="text-muted" onClick={() => onDismissNote(item.id)}>
            <T k="ok" />
          </button>
        </p>
      ))}
      <div className={framed ? "flex-1 pb-6" : undefined}>{children}</div>
      <nav
        className={
          framed
            ? "sticky bottom-0 -mx-[var(--preset-pad,var(--page-padding,1.25rem))] border-t border-line bg-bg/95 px-[var(--preset-pad,var(--page-padding,1.25rem))] py-3 backdrop-blur"
            : "fixed inset-x-0 bottom-0 border-t border-line bg-bg/95 px-[var(--preset-pad,var(--page-padding,1.25rem))] py-3 backdrop-blur"
        }
      >
        <div className="mx-auto flex max-w-md gap-[var(--space-sm,0.5rem)]">
          {TABS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => onTab(item)}
              className={`${S.tab} ${tab === item ? S.tabOn : S.tabOff}`}
            >
              <IconSlot slot={`tab.${item}` as IconSlotId} />
              {item}
            </button>
          ))}
        </div>
      </nav>
    </main>
  );
}
