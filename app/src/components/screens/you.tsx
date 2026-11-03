import type { ChangeEvent } from "react";
import { INTENTS, INTENT_LABELS, SHOW_ME } from "@/lib/intents-profile";
import { S } from "./style";
import { T, useT } from "./copy-context";
import { Field, GenderSelect, NumberField, SHOW_ME_LABEL, SelectField } from "./fields";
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
  onBio: (value: string) => void;
  onRest: (rest: YouRest) => void;
  onPrefs: (prefs: YouPrefs) => void;
  onInterestsText: (value: string) => void;
  onPrompt: (index: number, prompt: { question: string; answer: string }) => void;
  onPickPhoto: (event: ChangeEvent<HTMLInputElement>) => void;
  onRemoveLastPhoto: () => void;
  onSave: () => void;
};

/** Calm press and fade (docs/16): short, no bounce, off under reduced motion. */
const PRESS = "transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.98] motion-reduce:transition-none motion-reduce:active:scale-100";
const FADE_IN = "transition-opacity duration-200 ease-out starting:opacity-0 motion-reduce:transition-none";

/** Your own profile: an edit form, and a preview of how others see the card. */
export function YouView(props: YouViewProps) {
  const t = useT();
  const { screen, name, age, city, bio, photos, rest, prefs, interestsText, note } = props;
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

  return (
    <section className="space-y-4">
      <div className="flex gap-[var(--space-sm,0.5rem)]">
        {(["edit", "preview"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => props.onScreen(item)}
            className={`${S.tab} ${PRESS} ${screen === item ? S.tabOn : S.tabOff}`}
          >
            {item}
          </button>
        ))}
      </div>
      {screen === "preview" ? (
        <div key="preview" className={`space-y-4 ${FADE_IN}`}>
          <PublicProfile {...card} />
          <p className="type-sm text-muted">
            <T k="previewNote" />
          </p>
        </div>
      ) : (
        <div key="edit" className={`space-y-4 ${FADE_IN}`}>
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
              <label className={`min-h-11 flex-1 cursor-pointer rounded-[var(--radius-full,9999px)] bg-surface px-4 py-2 text-center type-sm ${PRESS}`}>
                <T k="addPhoto" />
                <input type="file" accept="image/*" className="hidden" onChange={props.onPickPhoto} />
              </label>
              {photos.length > 0 && (
                <button
                  type="button"
                  className={`min-h-11 rounded-[var(--radius-full,9999px)] px-4 type-sm text-muted ${PRESS}`}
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
          <label className="block type-sm text-muted">
            <T k="fieldYourIntent" />
            <select
              value={prefs.intent}
              onChange={(event) => props.onPrefs({ ...prefs, intent: event.target.value })}
              className={S.input}
            >
              {INTENTS.map((value) => (
                <option key={value} value={value}>
                  {INTENT_LABELS[value]}
                </option>
              ))}
            </select>
          </label>
          <GenderSelect value={rest.gender} onChange={(gender) => props.onRest({ ...rest, gender })} />
          <label className="block type-sm text-muted">
            <T k="fieldHeight" />
            <input
              type="number"
              value={rest.heightCm ?? ""}
              onChange={(event) =>
                props.onRest({ ...rest, heightCm: event.target.value === "" ? null : Number(event.target.value) })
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
          <Field label={t("fieldInterests")} value={interestsText} onChange={props.onInterestsText} />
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
          <label className="block type-sm text-muted">
            <T k="fieldShowMe" />
            <select
              value={prefs.showMe}
              onChange={(event) => props.onPrefs({ ...prefs, showMe: event.target.value })}
              className={S.input}
            >
              {SHOW_ME.map((value) => (
                <option key={value} value={value}>
                  {t(SHOW_ME_LABEL[value])}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-[var(--space-sm,0.5rem)]">
            <NumberField label={t("fieldAgeFrom")} value={prefs.ageMin} onChange={(ageMin) => props.onPrefs({ ...prefs, ageMin })} />
            <NumberField label={t("fieldAgeTo")} value={prefs.ageMax} onChange={(ageMax) => props.onPrefs({ ...prefs, ageMax })} />
          </div>
          <NumberField
            label={t("fieldDistance")}
            value={prefs.maxDistanceKm}
            onChange={(maxDistanceKm) => props.onPrefs({ ...prefs, maxDistanceKm })}
          />
          <label className="block type-sm text-muted">
            <T k="fieldDealbreaker" />
            <select
              value={prefs.intentDealbreaker}
              onChange={(event) => props.onPrefs({ ...prefs, intentDealbreaker: event.target.value })}
              className={S.input}
            >
              <option value="">{t("dealbreakerNone")}</option>
              {INTENTS.map((value) => (
                <option key={value} value={value}>
                  {t("dealbreakerOnly", { intent: INTENT_LABELS[value] })}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className={`${S.primary} ${PRESS}`} onClick={props.onSave}>
            <T k="save" />
          </button>
          {note && <p className={`type-sm text-muted ${FADE_IN}`}>{note}</p>}
        </div>
      )}
    </section>
  );
}
