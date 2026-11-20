import { Fragment, useId, useState, type ChangeEvent, type ReactNode } from "react";
import { INTENTS, INTENT_LABELS, SHOW_ME } from "@/lib/intents-profile";
import { CASUAL_INTENT, CASUAL_STYLES, CASUAL_STYLE_LABEL } from "@/lib/intents-mode";
import { PhotoViewer, Select, Switch, Tabs } from "@/components/ui";
import { S } from "./style";
import { T } from "./copy-context";
import { RecentAllocations } from "./allocations";
import { useLiveSectionOrder } from "./design-context";
import { useT } from "./copy-hooks";
import type { Allocations } from "@/lib/intents-allocations";
import { Field, GenderSelect, NumberField, SelectField } from "./fields";
import { SHOW_ME_LABEL } from "./field-labels";
import { Gallery, PublicProfile, type PublicProfileProps } from "./profile";
import type { ModuleConfig } from "./modules";

export type YouRest = {
  heightCm: number | null;
  kids: string;
  smoking: string;
  drinking: string;
  prompts: { question: string; answer: string }[];
  gender: string;
  interests: string[];
};
export type YouPrefs = {
  ageMin: number;
  ageMax: number;
  maxDistanceKm: number;
  intent: string;
  intentDealbreaker: string;
  showMe: string;
};

/**
 * Casual wording (docs/12): passed only when the SAVED intent is Short-term or FWB, so the
 * server's setMode will accept it. Each change saves at once.
 */
export type YouCasual = {
  /** The saved style, or null while casual wording is off. */
  style: string | null;
  /** A save is in flight: the controls wait. */
  busy?: boolean;
  /** Shown after a failed save; the controls keep the saved state. */
  error?: string;
  /** Turn casual wording off (clears the style). */
  onOff: () => void;
  /** Turn it on with this style, or change the style. */
  onStyle: (style: string) => void;
};

/** You's parts and the playground sections each stands for ("you:B"). Save has none, so it stays last. */
const YOU_TOP = [
  { id: "header", from: ["header"] },
  { id: "tabs", from: ["mode", "form"] },
] as const;
const YOU_EDIT = [
  { id: "form", from: ["form"] },
  { id: "allocations", from: ["allocations"] },
  { id: "save", from: [] },
] as const;

export type YouViewProps = {
  screen: "edit" | "preview";
  onScreen: (screen: "edit" | "preview") => void;
  name: string;
  age: number | null;
  city: string;
  bio: string;
  photos: string[];
  rest: YouRest;
  prefs: YouPrefs;
  interestsText: string;
  note: string;
  modules?: ModuleConfig[];
  /** Your own tokens per day, last 7 days (private; shown on the edit view only). */
  allocations?: Allocations;
  onBio: (value: string) => void;
  onRest: (rest: YouRest) => void;
  onPrefs: (prefs: YouPrefs) => void;
  onInterestsText: (value: string) => void;
  onPrompt: (index: number, prompt: { question: string; answer: string }) => void;
  onPickPhoto: (event: ChangeEvent<HTMLInputElement>) => void;
  onRemoveLastPhoto: () => void;
  onSave: () => void;
  casual?: YouCasual;
};

/** Your own profile: an edit form, and a preview of how others see the card. */
export function YouView(props: YouViewProps) {
  const t = useT();
  const topOrder = useLiveSectionOrder("you:B", YOU_TOP);
  const editOrder = useLiveSectionOrder("you:B", YOU_EDIT);
  const { screen, name, age, city, bio, photos, rest, prefs, interestsText, note } = props;
  // The full-screen photo viewer on your own Preview tab: no Express interest / Not for me (you
  // cannot express interest in yourself) — just close, swipe and the photo count.
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const card: PublicProfileProps = {
    name: name || t("youFallbackName"),
    age: age ?? undefined,
    city,
    photos,
    bio,
    intent: prefs.intent,
    heightCm: rest.heightCm,
    kids: rest.kids,
    smoking: rest.smoking,
    drinking: rest.drinking,
    prompts: rest.prompts,
    interests: rest.interests,
    modules: props.modules,
  };

  // Design Playground only: the photo ring and the tabs in the order saved in the playground ("you:B").
  const topParts: Record<string, ReactNode> = {
    header: (
      <>
        {/* You redesign, Variation B (owner 2026-11-10): your own photo in a plain ring (no data) above the tabs. */}
        <div className="mb-4 flex justify-center">
          <button
            type="button"
            onClick={() => { if (photos[0]) setViewerIndex(0); }}
            disabled={!photos[0]}
            className="grid size-28 place-items-center rounded-full border-4 border-accent bg-bg p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default"
            aria-label={photos[0] ? t("photoViewerOpen", { name, n: 1, total: photos.length }) : undefined}
          >
            {photos[0] ? (
              <img src={photos[0]} alt="" className="size-full rounded-full object-cover" />
            ) : (
              <span className="size-full rounded-full bg-surface" />
            )}
          </button>
        </div>
      </>
    ),
    tabs: (
      <Tabs
        value={screen}
        onValueChange={props.onScreen}
        items={[
          { value: "edit", label: "edit", content: editForm() },
          {
            value: "preview",
            label: "preview",
            content: (
              <div className="space-y-[var(--preset-gap,1rem)] motion-fade-in">
                <PublicProfile {...card} onPhotoTap={setViewerIndex} />
                <PhotoViewer
                  open={viewerIndex != null}
                  onOpenChange={(open) => {
                    if (!open) setViewerIndex(null);
                  }}
                  photos={photos}
                  index={viewerIndex ?? 0}
                  onIndexChange={setViewerIndex}
                  name={card.name}
                  closeLabel={t("photoViewerClose")}
                  positionLabel={t("photoViewerPosition", {
                    n: (viewerIndex ?? 0) + 1,
                    total: photos.length,
                  })}
                  previousLabel={t("photoViewerPrevious")}
                  nextLabel={t("photoViewerNext")}
                />
                <p className="type-sm text-muted">
                  <T k="previewNote" />
                </p>
              </div>
            ),
          },
        ]}
      />
    ),
  };

  return (
    <section>
      {topOrder.map((id) => (
        <Fragment key={id}>{topParts[id]}</Fragment>
      ))}
    </section>
  );

  function editForm() {
    // Design Playground only: the form and the allocations graph in the saved order; Save is always last.
    const editParts: Record<string, ReactNode> = {
      form: (
        <>
          <h2 className="font-display type-3xl">
            <T k="editTitle" />
          </h2>
          <p className="type-sm text-muted">
            <T k="editIntro" vars={{ name }} />
          </p>
          <div>
            <p className="type-sm text-muted">
              <T k="photosHint" />
            </p>
            <Gallery photos={photos} name={name || t("youFallbackName")} />
            <div className="mt-2 flex gap-[var(--space-sm,0.5rem)]">
              <label className="min-h-11 flex-1 cursor-pointer rounded-[var(--radius-full,9999px)] bg-surface px-4 py-2 text-center type-sm motion-press">
                <T k="addPhoto" />
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={props.onPickPhoto}
                />
              </label>
              {photos.length > 0 && (
                <button
                  type="button"
                  className="min-h-11 rounded-[var(--radius-full,9999px)] px-4 type-sm text-muted motion-press"
                  onClick={props.onRemoveLastPhoto}
                >
                  <T k="removeLastPhoto" />
                </button>
              )}
            </div>
          </div>
          <label className="block type-sm text-muted">
            <T k="fieldBio" />
            <textarea
              value={bio}
              maxLength={280}
              onChange={(event) => props.onBio(event.target.value)}
              className={`${S.textarea} mt-1 min-h-28`}
            />
          </label>
          <Select
            label={<T k="fieldYourIntent" />}
            value={prefs.intent}
            onChange={(intent) => props.onPrefs({ ...prefs, intent })}
            options={INTENTS.map((value) => ({ value, label: INTENT_LABELS[value] }))}
          />
          {props.casual && prefs.intent === CASUAL_INTENT && <CasualWording {...props.casual} />}
          <GenderSelect
            value={rest.gender}
            onChange={(gender) => props.onRest({ ...rest, gender })}
          />
          <label className="block type-sm text-muted">
            <T k="fieldHeight" />
            <input
              type="number"
              value={rest.heightCm ?? ""}
              onChange={(event) =>
                props.onRest({
                  ...rest,
                  heightCm: event.target.value === "" ? null : Number(event.target.value),
                })
              }
              className={S.input}
            />
          </label>
          <SelectField
            label={t("fieldKids")}
            value={rest.kids}
            options={["", "wants kids", "has kids", "doesn't want kids", "not sure"]}
            onChange={(kids) => props.onRest({ ...rest, kids })}
          />
          <SelectField
            label={t("fieldSmoking")}
            value={rest.smoking}
            options={["", "no", "sometimes", "yes"]}
            onChange={(smoking) => props.onRest({ ...rest, smoking })}
          />
          <SelectField
            label={t("fieldDrinking")}
            value={rest.drinking}
            options={["", "no", "sometimes", "yes"]}
            onChange={(drinking) => props.onRest({ ...rest, drinking })}
          />
          <Field
            label={t("fieldInterests")}
            value={interestsText}
            onChange={props.onInterestsText}
          />
          <div className="space-y-3">
            {[0, 1, 2].map((index) => (
              <div key={index} className="space-y-2">
                <Field
                  label={t("fieldPrompt", { n: index + 1 })}
                  value={rest.prompts[index]?.question ?? ""}
                  onChange={(question) =>
                    props.onPrompt(index, { question, answer: rest.prompts[index]?.answer ?? "" })
                  }
                />
                <Field
                  label={t("fieldAnswer")}
                  value={rest.prompts[index]?.answer ?? ""}
                  onChange={(answer) =>
                    props.onPrompt(index, { question: rest.prompts[index]?.question ?? "", answer })
                  }
                />
              </div>
            ))}
          </div>
          <h3 className="font-display type-2xl">
            <T k="whoYouSeeTitle" />
          </h3>
          <p className="type-sm text-muted">
            <T k="whoYouSeeBody" />
          </p>
          <Select
            label={<T k="fieldShowMe" />}
            value={prefs.showMe}
            onChange={(showMe) => props.onPrefs({ ...prefs, showMe })}
            options={SHOW_ME.map((value) => ({ value, label: t(SHOW_ME_LABEL[value]) }))}
          />
          <div className="grid grid-cols-2 gap-[var(--space-sm,0.5rem)]">
            <NumberField
              label={t("fieldAgeFrom")}
              value={prefs.ageMin}
              onChange={(ageMin) => props.onPrefs({ ...prefs, ageMin })}
            />
            <NumberField
              label={t("fieldAgeTo")}
              value={prefs.ageMax}
              onChange={(ageMax) => props.onPrefs({ ...prefs, ageMax })}
            />
          </div>
          <NumberField
            label={t("fieldDistance")}
            value={prefs.maxDistanceKm}
            onChange={(maxDistanceKm) => props.onPrefs({ ...prefs, maxDistanceKm })}
          />
          <Select
            label={<T k="fieldDealbreaker" />}
            value={prefs.intentDealbreaker}
            onChange={(intentDealbreaker) => props.onPrefs({ ...prefs, intentDealbreaker })}
            options={[
              { value: "", label: t("dealbreakerNone") },
              ...INTENTS.map((value) => ({
                value,
                label: t("dealbreakerOnly", { intent: INTENT_LABELS[value] }),
              })),
            ]}
          />
        </>
      ),
      allocations: props.allocations ? (
        <RecentAllocations tokens={props.allocations.tokens} max={props.allocations.max} />
      ) : null,
      save: (
        <>
          <button type="button" className={`${S.primary} motion-press`} onClick={props.onSave}>
            <T k="save" />
          </button>
          {note && <p className="type-sm text-muted motion-fade-in">{note}</p>}
        </>
      ),
    };
    return (
      <div className="space-y-[var(--preset-gap,1rem)] motion-fade-in">
        {editOrder.map((id) => (
          <Fragment key={id}>{editParts[id]}</Fragment>
        ))}
      </div>
    );
  }
}

/**
 * The Casual wording switch and style picker (docs/12). The database only holds casual mode
 * with a style, so switching on just opens the picker; the first style tapped saves it.
 * Leaving without a pick keeps it off. Switching off saves at once and clears the style.
 */
function CasualWording({ style, busy, error, onOff, onStyle }: YouCasual) {
  const t = useT();
  const labelId = useId();
  const hintId = useId();
  const [picking, setPicking] = useState(false);
  const on = style !== null || picking;
  return (
    <div className="space-y-2">
      <Switch
        label={t("casualSwitch")}
        hint={t("casualSwitchHint")}
        checked={on}
        disabled={busy}
        onCheckedChange={(next) => {
          if (next) {
            setPicking(true);
            return;
          }
          setPicking(false);
          if (style !== null) onOff();
        }}
      />
      {on && (
        <div role="group" aria-labelledby={labelId} aria-describedby={hintId} className="space-y-2">
          <div>
            <p id={labelId} className="type-sm text-muted">
              <T k="casualStyleLabel" />
            </p>
            <p id={hintId} className="type-xs text-muted">
              <T k="casualStyleHint" />
            </p>
          </div>
          <div className="grid gap-[var(--space-sm,0.5rem)]">
            {CASUAL_STYLES.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={style === value}
                disabled={busy}
                onClick={() => {
                  if (style !== value) onStyle(value);
                }}
                className={`${S.choice} w-full text-left aria-pressed:border-accent aria-pressed:bg-bg disabled:opacity-60`}
              >
                {CASUAL_STYLE_LABEL[value]}
              </button>
            ))}
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="type-sm text-accent">
          {error}
        </p>
      )}
    </div>
  );
}
