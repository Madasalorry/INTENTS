import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import {
  getMe,
  getPerson,
  listRefundNotes,
  dismissRefundNote,
  listDiscover,
  listInbox,
  listMatches,
  listMessages,
  flagMessage,
  reciprocate,
  saveProfile,
  sendInterest,
  sendMessage,
  unmatch,
  dismissInterest,
  blockPerson,
  noteChoiceOpened,
  noteInterestOpened,
  reportPerson,
  passPerson,
  saveDetails,
  savePhotos,
  savePreferences,
} from "@/lib/intents.functions";
import { GENDERS, intentLabel, INTENTS, INTENT_LABELS, SHOW_ME } from "@/lib/intents-profile";
import { t, type CopyKey } from "@/lib/copy";

const GENDER_LABEL: Record<string, CopyKey> = {
  man: "genderMan",
  woman: "genderWoman",
  non_binary: "genderNonBinary",
  prefer_not: "genderPreferNot",
};
const SHOW_ME_LABEL: Record<string, CopyKey> = {
  everyone: "showMeEveryone",
  men: "showMeMen",
  women: "showMeWomen",
  non_binary: "showMeNonBinary",
};

export const Route = createFileRoute("/")({ component: Home });

type Tab = "discover" | "inbox" | "chat" | "you";

function Home() {
  const { user, isPending } = useCurrentUserState();
  if (user) return <App />;
  return <Landing checking={isPending} />;
}

function Landing({ checking }: { checking: boolean }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-end px-6 pb-16 pt-20">
      <p className="font-display text-sm tracking-[0.2em] text-muted">{t("appName")}</p>
      <h1 className="font-display mt-4 text-5xl leading-[1.05]">{t("landingTitle")}</h1>
      <p className="mt-5 max-w-sm text-lg text-muted">
        {t("landingBody")}
      </p>
      {checking ? (
        <p className="mt-10 text-muted">{t("landingChecking")}</p>
      ) : (
        <Link
          to="/login"
          className="mt-10 inline-flex min-h-12 items-center justify-center rounded-full bg-accent px-6 font-semibold text-accent-ink"
        >
          {t("landingStart")}
        </Link>
      )}
    </main>
  );
}

function App() {
  const [tab, setTab] = useState<Tab>("discover");
  const [ready, setReady] = useState<boolean | null>(null);
  const [balance, setBalance] = useState(10);
  const [name, setName] = useState("");
  const [notes, setNotes] = useState<{ id: string; text: string }[]>([]);
  const [demo, setDemo] = useState(false);
  const [forbidden, setForbidden] = useState(false);

  async function refreshMe() {
    const me = await getMe();
    setDemo(me.demoMode);
    setReady(Boolean(me.profile));
    setBalance(me.balance);
    setName(me.profile?.display_name ?? "");
    const refunds = await listRefundNotes();
    setNotes(refunds.notes);
  }

  useEffect(() => {
    refreshMe().catch((err) => {
      if ((err as Error)?.message === "Forbidden") setForbidden(true);
      setReady(false);
    });
  }, []);

  if (forbidden) {
    return (
      <main className="mx-auto max-w-md px-6 py-16">
        <p className="text-muted">{t("notAllowed")}</p>
        <div className="mt-6">
          <UserButton />
        </div>
      </main>
    );
  }

  if (ready === null) {
    return <main className="mx-auto max-w-md px-6 py-16 text-muted">{t("loadingAllowance")}</main>;
  }
  if (!ready) return <Onboarding onDone={refreshMe} />;

  return (
    <main className="mx-auto min-h-screen max-w-md px-5 pb-28 pt-6">
      {demo && (
        <p role="status" className="mb-4 rounded-2xl border border-line px-4 py-2 text-xs text-muted">
          <span className="font-semibold tracking-[0.12em]">{t("devModeLabel")}</span> {t("devModeBody")}
        </p>
      )}
      <header className="mb-6 flex items-center justify-between">
        <div>
          <p className="font-display text-xs tracking-[0.18em] text-muted">{t("appName")}</p>
          <p className="font-display text-2xl">{name}</p>
        </div>
        <div className="text-right">
          <p className="text-sm text-muted">{t("tokensToday", { n: balance })}</p>
          <UserButton />
        </div>
      </header>
      {notes.map((item) => (
        <p key={item.id} className="mb-4 rounded-2xl bg-surface px-4 py-3 text-sm">
          {item.text}{" "}
          <button
            type="button"
            className="text-muted"
            onClick={async () => {
              await dismissRefundNote({ data: { id: item.id } });
              setNotes((current) => current.filter((note) => note.id !== item.id));
            }}
          >
            {t("ok")}
          </button>
        </p>
      ))}
      {tab === "discover" && <Discover balance={balance} onSpent={refreshMe} onMatched={() => setTab("chat")} />}
      {tab === "inbox" && <Inbox balance={balance} onMatched={() => setTab("chat")} onSpent={refreshMe} />}
      {tab === "chat" && <Chat />}
      {tab === "you" && <You />}
      <nav className="fixed inset-x-0 bottom-0 border-t border-line bg-bg/95 px-5 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-md gap-2">
          {(["discover", "inbox", "chat", "you"] as Tab[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTab(item)}
              className={`min-h-11 flex-1 rounded-full capitalize ${tab === item ? "bg-ink text-bg" : "bg-surface text-ink"}`}
            >
              {item}
            </button>
          ))}
        </div>
      </nav>
    </main>
  );
}

function Onboarding({ onDone }: { onDone: () => Promise<void> }) {
  const [form, setForm] = useState({
    displayName: "",
    age: 29,
    city: "",
    intent: "dating",
    ageMin: 25,
    ageMax: 40,
    maxDistanceKm: 50,
    gender: "",
  });
  const [error, setError] = useState("");

  return (
    <main className="mx-auto max-w-md px-6 py-10">
      <h1 className="font-display text-4xl">{t("onboardingTitle")}</h1>
      <p className="mt-4 text-muted">
        {t("onboardingBody")}
      </p>
      <form
        className="mt-8 space-y-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const result = await saveProfile({ data: form });
          if (!result.ok) {
            setError(t("onboardingError"));
            return;
          }
          await onDone();
        }}
      >
        <Field label={t("fieldName")} value={form.displayName} onChange={(displayName) => setForm({ ...form, displayName })} />
        <label className="block text-sm text-muted">
          {t("fieldAge")}
          <input
            type="number"
            min={18}
            value={form.age}
            onChange={(event) => setForm({ ...form, age: Number(event.target.value) })}
            className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-surface px-3"
          />
        </label>
        <Field label={t("fieldCity")} value={form.city} onChange={(city) => setForm({ ...form, city })} />
        <GenderSelect value={form.gender} onChange={(gender) => setForm({ ...form, gender })} />
        <label className="block text-sm text-muted">
          {t("fieldIntent")}
          <select
            value={form.intent}
            onChange={(event) => setForm({ ...form, intent: event.target.value })}
            className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-surface px-3"
          >
            {INTENTS.map((value) => (
              <option key={value} value={value}>
                {INTENT_LABELS[value]}
              </option>
            ))}
          </select>
        </label>
        {error && <p className="text-sm text-accent">{error}</p>}
        <button type="submit" className="min-h-12 w-full rounded-full bg-accent font-semibold text-accent-ink">
          {t("onboardingSubmit")}
        </button>
      </form>
    </main>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm text-muted">
      {label}
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-surface px-3 text-ink"
      />
    </label>
  );
}

function Gallery({ photos, name }: { photos: string[]; name: string }) {
  if (!photos.length) {
    return (
      <div className="flex h-56 items-end bg-ink p-6 text-bg">
        <p className="font-display text-5xl">{name.slice(0, 1) || t("galleryInitialFallback")}</p>
      </div>
    );
  }
  return (
    <div className="flex h-72 snap-x snap-mandatory overflow-x-auto bg-ink">
      {photos.map((src, index) => (
        <img key={index} src={src} alt="" className="h-72 w-full shrink-0 snap-center object-cover" />
      ))}
    </div>
  );
}

function compressPhoto(file: File) {
  return new Promise<string>((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      const canvas = document.createElement("canvas");
      const max = 800;
      const scale = Math.min(1, max / Math.max(image.width, image.height));
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("canvas"));
        return;
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.7));
    };
    image.onerror = () => reject(new Error("image"));
    image.src = url;
  });
}

function PublicProfile({
  name,
  age,
  city,
  photos,
  bio,
  intent,
  heightCm,
  kids,
  smoking,
  drinking,
  prompts,
  interests = [],
  line,
}: {
  name: string;
  age?: number;
  city?: string;
  photos: string[];
  bio: string;
  intent: string;
  heightCm: number | null;
  kids: string;
  smoking: string;
  drinking: string;
  prompts: { question: string; answer: string }[];
  interests?: string[];
  line?: string;
}) {
  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-surface">
      <div className="relative bg-ink text-bg">
        <Gallery photos={photos} name={name} />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/80 p-6">
          <h2 className="font-display text-3xl">
            {name}
            {age ? `, ${age}` : ""}
          </h2>
          {(city || line) && (
            <p className="text-bg/80">
              {[city, line].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
      </div>
      <div className="space-y-3 p-5">
        {bio && <p>{bio}</p>}
        {intent && <p className="text-sm text-muted">{intentLabel(intent)}</p>}
        {interests.length > 0 && <p className="text-sm text-muted">{t("interestsLine", { list: interests.join(" · ") })}</p>}
        <ul className="text-sm text-muted">
          {heightCm != null && <li>{t("heightCm", { n: heightCm })}</li>}
          {kids && <li>{kids}</li>}
          {smoking && <li>{t("smokingLine", { value: smoking })}</li>}
          {drinking && <li>{t("drinkingLine", { value: drinking })}</li>}
        </ul>
        {prompts
          .filter((prompt) => prompt.question && prompt.answer)
          .map((prompt) => (
            <p key={prompt.question}>
              <span className="block text-sm text-muted">{prompt.question}</span>
              {prompt.answer}
            </p>
          ))}
      </div>
    </article>
  );
}

function OtherProfile({
  userId,
  interestId,
  balance,
  onBack,
  onSpent,
  onLeft,
  onMatched,
}: {
  userId: string;
  interestId?: string;
  balance: number;
  onBack?: () => void;
  onSpent: () => Promise<void>;
  onLeft: () => void;
  onMatched: () => void;
}) {
  const [view, setView] = useState<Awaited<ReturnType<typeof getPerson>> | null>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    getPerson({ data: userId }).then(setView);
  }, [userId]);

  if (!view) return <p className="text-muted">{t("loadingProfile")}</p>;
  if (!view.ok) return <p className="text-muted">{t("profileUnavailable")}</p>;
  const person = view.person;
  const prompts = person.prompts as { question: string; answer: string }[];

  async function choose(level: "standard" | "high" | "strong") {
    if (!interestId) noteChoiceOpened({ data: { profileId: userId } });
    const result = interestId
      ? await reciprocate({ data: { interestId, level } })
      : await sendInterest({ data: { recipientId: userId, level } });
    if (!result.ok) {
      setNote(
        result.error === "daily_spend_cap" || result.error === "insufficient_balance"
          ? t("notEnoughToday")
          : result.error === "active_interest_exists"
            ? t("alreadySent")
            : t("didNotSend"),
      );
      return;
    }
    if (interestId) onMatched();
    else {
      setNote(t("interestSentNote"));
      await onSpent();
    }
  }

  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-surface">
      {onBack && (
        <button type="button" className="px-5 pt-4 text-sm text-muted" onClick={onBack}>
          {t("back")}
        </button>
      )}
      <PublicProfile
        name={person.display_name}
        age={person.age}
        city={person.city}
        photos={person.photos}
        bio={person.bio ?? ""}
        intent={person.intent}
        heightCm={person.height_cm}
        kids={person.kids ?? ""}
        smoking={person.smoking ?? ""}
        drinking={person.drinking ?? ""}
        prompts={prompts}
        interests={person.interests}
        line={t("distanceKm", { n: person.distance_km })}
      />
      <div className="space-y-3 p-5 pt-0">
        {view.badge && <p className="inline-flex rounded-full bg-bg px-3 py-1 text-sm">{view.badge}</p>}
        {view.match_id ? (
          <button type="button" className="min-h-12 w-full rounded-full bg-accent font-semibold text-accent-ink" onClick={onMatched}>
            {t("openChat")}
          </button>
        ) : view.interest_sent ? (
          <p className="text-sm">{t("interestSent")}</p>
        ) : (
          <div className="grid gap-2">
            <p className="text-sm text-muted">{t("tokensLeftToday", { n: balance })}</p>
            <Choice label={t("levelStandard")} cost={t("costStandard")} onClick={() => choose("standard")} />
            <Choice label={t("levelHigh")} cost={t("costHigh")} onClick={() => choose("high")} />
            <Choice label={t("levelStrong")} cost={t("costStrong")} onClick={() => choose("strong")} />
          </div>
        )}
        {note && <p className="text-sm">{note}</p>}
        {!view.match_id && (
          <button
            type="button"
            className="min-h-11 w-full text-sm text-muted"
            onClick={async () => {
              if (interestId) await dismissInterest({ data: { interestId } });
              else await passPerson({ data: { userId } });
              onLeft();
            }}
          >
            {t("notForMe")}
          </button>
        )}
      </div>
    </article>
  );
}

function You() {
  const [bio, setBio] = useState("");
  const [name, setName] = useState("");
  const [age, setAge] = useState<number | null>(null);
  const [city, setCity] = useState("");
  const [note, setNote] = useState("");
  const [rest, setRest] = useState({ heightCm: null as number | null, kids: "", smoking: "", drinking: "", prompts: [] as { question: string; answer: string }[], gender: "", interests: [] as string[] });
  const [interestsText, setInterestsText] = useState("");
  const [prefs, setPrefs] = useState({
    ageMin: 25,
    ageMax: 40,
    maxDistanceKm: 50,
    intent: "dating",
    intentDealbreaker: "",
    showMe: "everyone",
  });
  const [photos, setPhotos] = useState<string[]>([]);
  const [screen, setScreen] = useState<"edit" | "preview">("edit");

  useEffect(() => {
    getMe().then((me) => {
      const profile = me.profile;
      if (!profile) return;
      setName(profile.display_name ?? "");
      setAge(profile.age);
      setCity(profile.city ?? "");
      setBio(profile.bio ?? "");
      setRest({
        heightCm: profile.height_cm,
        kids: profile.kids ?? "",
        smoking: profile.smoking ?? "",
        drinking: profile.drinking ?? "",
        prompts: Array.isArray(profile.prompts) ? profile.prompts : [],
        gender: profile.gender ?? "",
        interests: Array.isArray(profile.interests) ? profile.interests : [],
      });
      setInterestsText((Array.isArray(profile.interests) ? profile.interests : []).join(", "));
      setPrefs({
        ageMin: profile.age_min,
        ageMax: profile.age_max,
        maxDistanceKm: profile.max_distance_km,
        intent: profile.intent,
        intentDealbreaker: profile.intent_dealbreaker ?? "",
        showMe: profile.show_me ?? "everyone",
      });
      setPhotos(Array.isArray(profile.photos) ? profile.photos : []);
    });
  }, []);

  function setPrompt(index: number, prompt: { question: string; answer: string }) {
    const prompts = [0, 1, 2].map((slot) => rest.prompts[slot] ?? { question: "", answer: "" });
    prompts[index] = prompt;
    setRest({ ...rest, prompts });
  }

  return (
    <section className="space-y-4">
      <div className="flex gap-2">
        {(["edit", "preview"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setScreen(item)}
            className={`min-h-11 flex-1 rounded-full capitalize ${screen === item ? "bg-ink text-bg" : "bg-surface text-ink"}`}
          >
            {item}
          </button>
        ))}
      </div>
      {screen === "preview" ? (
        <>
          <PublicProfile
            name={name || t("youFallbackName")}
            age={age ?? undefined}
            city={city}
            photos={photos}
            bio={bio}
            intent={prefs.intent}
            heightCm={rest.heightCm}
            kids={rest.kids}
            smoking={rest.smoking}
            drinking={rest.drinking}
            prompts={rest.prompts}
            interests={rest.interests}
          />
          <p className="text-sm text-muted">{t("previewNote")}</p>
        </>
      ) : (
        <>
          <h2 className="font-display text-3xl">{t("editTitle")}</h2>
          <p className="text-sm text-muted">{t("editIntro", { name })}</p>
          <div>
            <p className="text-sm text-muted">{t("photosHint")}</p>
            <Gallery photos={photos} name={name || t("youFallbackName")} />
            <div className="mt-2 flex gap-2">
              <label className="min-h-11 flex-1 cursor-pointer rounded-full bg-surface px-4 py-2 text-center text-sm">
                {t("addPhoto")}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (!file || photos.length >= 6) return;
                    const data = await compressPhoto(file);
                    if (data.length > 180000) {
                      setNote(t("photoTooLarge"));
                      return;
                    }
                    const next = [...photos, data];
                    const result = await savePhotos({ data: { photos: next } });
                    if (!result.ok) {
                      setNote(t("photoNotSaved"));
                      return;
                    }
                    setPhotos(result.photos);
                    setNote(t("photoSaved"));
                  }}
                />
              </label>
              {photos.length > 0 && (
                <button
                  type="button"
                  className="min-h-11 rounded-full px-4 text-sm text-muted"
                  onClick={async () => {
                    const next = photos.slice(0, -1);
                    const result = await savePhotos({ data: { photos: next } });
                    if (result.ok) setPhotos(result.photos);
                  }}
                >
                  {t("removeLastPhoto")}
                </button>
              )}
            </div>
          </div>
          <label className="block text-sm text-muted">
            {t("fieldBio")}
            <textarea
              value={bio}
              maxLength={280}
              onChange={(event) => setBio(event.target.value)}
              className="mt-1 min-h-28 w-full rounded-2xl border border-line bg-surface px-3 py-2 text-ink"
            />
          </label>
          <label className="block text-sm text-muted">
            {t("fieldYourIntent")}
            <select
              value={prefs.intent}
              onChange={(event) => setPrefs({ ...prefs, intent: event.target.value })}
              className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-surface px-3"
            >
              {INTENTS.map((value) => (
                <option key={value} value={value}>
                  {INTENT_LABELS[value]}
                </option>
              ))}
            </select>
          </label>
          <GenderSelect value={rest.gender} onChange={(gender) => setRest({ ...rest, gender })} />
          <label className="block text-sm text-muted">
            {t("fieldHeight")}
            <input
              type="number"
              value={rest.heightCm ?? ""}
              onChange={(event) =>
                setRest({ ...rest, heightCm: event.target.value === "" ? null : Number(event.target.value) })
              }
              className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-surface px-3 text-ink"
            />
          </label>
          <SelectField
            label={t("fieldKids")}
            value={rest.kids}
            options={["", "wants kids", "has kids", "doesn't want kids", "not sure"]}
            onChange={(kids) => setRest({ ...rest, kids })}
          />
          <SelectField
            label={t("fieldSmoking")}
            value={rest.smoking}
            options={["", "no", "sometimes", "yes"]}
            onChange={(smoking) => setRest({ ...rest, smoking })}
          />
          <SelectField
            label={t("fieldDrinking")}
            value={rest.drinking}
            options={["", "no", "sometimes", "yes"]}
            onChange={(drinking) => setRest({ ...rest, drinking })}
          />
          <Field
            label={t("fieldInterests")}
            value={interestsText}
            onChange={(value) => {
              setInterestsText(value);
              setRest({ ...rest, interests: value.split(",").map((item) => item.trim()).filter(Boolean) });
            }}
          />
          <div className="space-y-3">
            {[0, 1, 2].map((index) => (
              <div key={index} className="space-y-2">
                <Field
                  label={t("fieldPrompt", { n: index + 1 })}
                  value={rest.prompts[index]?.question ?? ""}
                  onChange={(question) => setPrompt(index, { question, answer: rest.prompts[index]?.answer ?? "" })}
                />
                <Field
                  label={t("fieldAnswer")}
                  value={rest.prompts[index]?.answer ?? ""}
                  onChange={(answer) => setPrompt(index, { question: rest.prompts[index]?.question ?? "", answer })}
                />
              </div>
            ))}
          </div>
          <h3 className="font-display text-2xl">{t("whoYouSeeTitle")}</h3>
          <p className="text-sm text-muted">{t("whoYouSeeBody")}</p>
          <label className="block text-sm text-muted">
            {t("fieldShowMe")}
            <select
              value={prefs.showMe}
              onChange={(event) => setPrefs({ ...prefs, showMe: event.target.value })}
              className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-surface px-3"
            >
              {SHOW_ME.map((value) => (
                <option key={value} value={value}>
                  {t(SHOW_ME_LABEL[value])}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <NumberField label={t("fieldAgeFrom")} value={prefs.ageMin} onChange={(ageMin) => setPrefs({ ...prefs, ageMin })} />
            <NumberField label={t("fieldAgeTo")} value={prefs.ageMax} onChange={(ageMax) => setPrefs({ ...prefs, ageMax })} />
          </div>
          <NumberField label={t("fieldDistance")} value={prefs.maxDistanceKm} onChange={(maxDistanceKm) => setPrefs({ ...prefs, maxDistanceKm })} />
          <label className="block text-sm text-muted">
            {t("fieldDealbreaker")}
            <select
              value={prefs.intentDealbreaker}
              onChange={(event) => setPrefs({ ...prefs, intentDealbreaker: event.target.value })}
              className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-surface px-3"
            >
              <option value="">{t("dealbreakerNone")}</option>
              {INTENTS.map((value) => (
                <option key={value} value={value}>
                  {t("dealbreakerOnly", { intent: INTENT_LABELS[value] })}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="min-h-12 w-full rounded-full bg-accent font-semibold text-accent-ink"
            onClick={async () => {
              const prompts = rest.prompts.filter((prompt) => prompt.question.trim() || prompt.answer.trim());
              const details = await saveDetails({ data: { bio, ...rest, prompts } });
              const preferences = await savePreferences({
                data: { ...prefs, intentDealbreaker: prefs.intentDealbreaker || null },
              });
              const problem =
                !details.ok && details.error === "prompts"
                  ? t("promptIncomplete")
                  : !details.ok && details.error === "interests"
                    ? t("interestsInvalid")
                    : t("checkPreferences");
              setNote(details.ok && preferences.ok ? t("saved") : problem);
            }}
          >
            {t("save")}
          </button>
          {note && <p className="text-sm text-muted">{note}</p>}
        </>
      )}
    </section>
  );
}

function GenderSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm text-muted">
      {t("fieldGender")}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-surface px-3"
      >
        <option value="">{t("selectSkip")}</option>
        {GENDERS.map((gender) => (
          <option key={gender} value={gender}>
            {t(GENDER_LABEL[gender])}
          </option>
        ))}
      </select>
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm text-muted">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-surface px-3"
      >
        {options.map((option) => (
          <option key={option || "none"} value={option}>
            {option || t("selectSkip")}
          </option>
        ))}
      </select>
    </label>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="block text-sm text-muted">
      {label}
      <input
        type="number"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1 min-h-11 w-full rounded-2xl border border-line bg-surface px-3 text-ink"
      />
    </label>
  );
}

function Discover({
  balance,
  onSpent,
  onMatched,
}: {
  balance: number;
  onSpent: () => Promise<void>;
  onMatched: () => void;
}) {
  const [items, setItems] = useState<Awaited<ReturnType<typeof listDiscover>>["items"]>([]);
  const [incomplete, setIncomplete] = useState<string | null>(null);

  useEffect(() => {
    listDiscover().then((result) => {
      setItems(result.items);
      setIncomplete(result.incomplete);
    });
  }, []);

  // Browse without spending: Previous/Next only move through the loaded list.
  const [position, setPosition] = useState(0);
  const index = Math.min(position, Math.max(items.length - 1, 0));
  const person = items[index];
  if (incomplete === "photo") {
    return <p className="text-muted">{t("discoverNeedsPhoto")}</p>;
  }
  if (!person) return <p className="text-muted">{t("discoverEmpty")}</p>;

  const removeCurrent = () => setItems((current) => current.filter((_, i) => i !== index));

  return (
    <div className="space-y-3">
      <OtherProfile
        key={person.user_id}
        userId={person.user_id}
        balance={balance}
        onSpent={async () => {
          removeCurrent();
          await onSpent();
        }}
        onLeft={removeCurrent}
        onMatched={onMatched}
      />
      {items.length > 1 && (
        <nav className="flex items-center justify-between text-sm" aria-label={t("discoverBrowse")}>
          <button type="button" disabled={index === 0} className="min-h-11 px-3 disabled:opacity-40" onClick={() => setPosition(index - 1)}>
            {t("discoverPrevious")}
          </button>
          <span className="text-muted">{t("discoverPosition", { n: index + 1, total: items.length })}</span>
          <button type="button" disabled={index >= items.length - 1} className="min-h-11 px-3 disabled:opacity-40" onClick={() => setPosition(index + 1)}>
            {t("discoverNext")}
          </button>
        </nav>
      )}
    </div>
  );
}

function Choice({ label, cost, onClick }: { label: string; cost: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-12 items-center justify-between rounded-2xl border border-line px-4">
      <span className="font-semibold">{label}</span>
      <span className="text-sm text-muted">{cost}</span>
    </button>
  );
}

function Inbox({
  balance,
  onMatched,
  onSpent,
}: {
  balance: number;
  onMatched: () => void;
  onSpent: () => Promise<void>;
}) {
  const [items, setItems] = useState<Awaited<ReturnType<typeof listInbox>>["items"]>([]);
  const [reporting, setReporting] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = useState(() => new Set<string>())[0];

  useEffect(() => {
    listInbox().then((result) => setItems(result.items));
  }, []);

  useEffect(() => {
    for (const item of items) {
      if (opened.has(item.interest_id)) continue;
      opened.add(item.interest_id);
      noteInterestOpened({ data: { interestId: item.interest_id } });
    }
  }, [items, opened]);

  if (!items.length) return <p className="text-muted">{t("inboxEmpty")}</p>;
  const open = items.find((item) => item.sender.profile_id === openId);
  if (open) {
    return (
      <OtherProfile
        userId={open.sender.profile_id}
        interestId={open.interest_id}
        balance={balance}
        onBack={() => setOpenId(null)}
        onSpent={onSpent}
        onLeft={() => {
          setItems((current) => current.filter((row) => row.interest_id !== open.interest_id));
          setOpenId(null);
        }}
        onMatched={onMatched}
      />
    );
  }

  async function reply(interestId: string, level: "standard" | "high" | "strong") {
    const result = await reciprocate({ data: { interestId, level } });
    if (!result.ok) {
      setNote(result.error === "daily_spend_cap" || result.error === "insufficient_balance" ? t("notEnoughToday") : t("didNotSend"));
      return;
    }
    onMatched();
  }

  return (
    <div className="space-y-4">
      {items.map((item) => (
        <article key={item.interest_id} className="rounded-3xl border border-line bg-surface p-5">
          <h2 className="font-display text-2xl">
            {item.sender.display_name}, {item.sender.age}
          </h2>
          <button type="button" className="mt-1 text-sm text-muted" onClick={() => setOpenId(item.sender.profile_id)}>
            {t("openProfile")}
          </button>
          <p className="text-sm text-muted">{item.sender.city}</p>
          <p className="mt-3 inline-flex rounded-full bg-bg px-3 py-1 text-sm">{item.badge}</p>
          <p className="mt-4 text-sm font-semibold">{t("expressInterestBack")}</p>
          <div className="mt-2 grid gap-2">
            <Choice label={t("levelStandard")} cost={t("costStandard")} onClick={() => reply(item.interest_id, "standard")} />
            <Choice label={t("levelHigh")} cost={t("costHigh")} onClick={() => reply(item.interest_id, "high")} />
            <Choice label={t("levelStrong")} cost={t("costStrong")} onClick={() => reply(item.interest_id, "strong")} />
          </div>
          {note && <p className="mt-2 text-sm">{note}</p>}
          <button
            type="button"
            className="mt-2 min-h-11 w-full rounded-full border border-line"
            onClick={async () => {
              const result = await dismissInterest({ data: { interestId: item.interest_id } });
              if (result.ok) setItems((current) => current.filter((row) => row.interest_id !== item.interest_id));
            }}
          >
            {t("notForMe")}
          </button>
          <div className="mt-3 flex gap-2">
            <Quiet
              label={t("block")}
              onClick={async () => {
                const result = await blockPerson({ data: { otherId: item.sender.profile_id } });
                if (result.ok) setItems((current) => current.filter((row) => row.interest_id !== item.interest_id));
              }}
            />
            <Quiet label={t("report")} onClick={() => setReporting(item.interest_id)} />
          </div>
          {reporting === item.interest_id && (
            <ReportForm
              name={item.sender.display_name}
              onSubmit={async (reason, noteText) => {
                const result = await reportPerson({
                  data: {
                    otherId: item.sender.profile_id,
                    reason,
                    note: noteText,
                    interestId: item.interest_id,
                  },
                });
                if (result.ok) setItems((current) => current.filter((row) => row.interest_id !== item.interest_id));
                return result.ok;
              }}
            />
          )}
        </article>
      ))}
    </div>
  );
}

function ReportForm({
  name,
  onSubmit,
}: {
  name: string;
  onSubmit: (reason: string, note: string) => Promise<boolean>;
}) {
  const [reason, setReason] = useState("Spam");
  const [note, setNote] = useState("");
  const [done, setDone] = useState(false);
  const reasons = ["Spam", "Harassment", "Fake profile", "Other"];

  if (done) return <p className="text-sm text-muted">{t("reportDone")}</p>;

  return (
    <form
      className="mt-3 space-y-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const ok = await onSubmit(reason, note);
        if (ok) setDone(true);
      }}
    >
      <p className="text-sm font-semibold">{t("reportTitle", { name })}</p>
      <div className="flex flex-wrap gap-2">
        {reasons.map((item) => (
          <button
            key={item}
            type="button"
            className={`min-h-11 rounded-full border border-line px-3 text-sm ${reason === item ? "bg-ink text-bg" : ""}`}
            onClick={() => setReason(item)}
          >
            {item}
          </button>
        ))}
      </div>
      <textarea
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder={t("reportPlaceholder")}
        className="min-h-20 w-full rounded-2xl border border-line px-3 py-2"
      />
      <button type="submit" className="min-h-11 rounded-full bg-ink px-4 text-sm text-bg">
        {t("reportSubmit")}
      </button>
    </form>
  );
}

function Quiet({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="min-h-11 flex-1 text-sm text-muted">
      {label}
    </button>
  );
}

function Chat() {
  const [matches, setMatches] = useState<Awaited<ReturnType<typeof listMatches>>["items"]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [messages, setMessages] = useState<{ id: string; sender_id: string; body: string; flagged?: boolean }[]>([]);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");
  const [reporting, setReporting] = useState(false);

  useEffect(() => {
    listMatches().then((result) => {
      setMatches(result.items);
      setActive(result.items[0]?.id ?? null);
    });
  }, []);

  useEffect(() => {
    if (!active) return;
    listMessages({ data: active }).then((result) => setMessages(result.messages));
  }, [active]);

  if (!matches.length) return <p className="text-muted">{note || t("chatEmpty")}</p>;

  const current = matches.find((item) => item.id === active);

  return (
    <section className="rounded-3xl border border-line bg-surface p-5">
      <h2 className="font-display text-2xl">{t("matchTitle")}</h2>
      <p className="text-sm text-muted">{t("matchSub")}</p>
      <p className="mt-3 text-sm">
        {current?.display_name} · {current?.their_badge}
      </p>
      <p className="text-sm">{t("youBadgeLine", { badge: current?.my_badge ?? "" })}</p>
      <button
        type="button"
        className="mt-2 text-sm text-muted"
        onClick={async () => {
          const otherId = matches.find((item) => item.id === active)?.other_id;
          if (!otherId) return;
          const result = await blockPerson({ data: { otherId, context: "match" } });
          if (result.ok) {
            setMatches((current) => current.filter((item) => item.id !== active));
            setActive(null);
            setMessages([]);
          }
        }}
      >
        {t("block")}
      </button>
      <button
        type="button"
        className="mt-2 ml-4 text-sm text-muted"
        onClick={async () => {
          if (!active) return;
          const result = await unmatch({ data: { matchId: active } });
          if (result.ok) {
            setNote(t("chatRemoved"));
            setMatches((current) => current.filter((item) => item.id !== active));
            setActive(null);
            setMessages([]);
          }
        }}
      >
        {t("unmatch")}
      </button>
      <button type="button" className="mt-2 ml-4 text-sm text-muted" onClick={() => setReporting(true)}>
        {t("report")}
      </button>
      {reporting && current && (
        <ReportForm
          name={current.display_name}
          onSubmit={async (reason, noteText) => {
            const result = await reportPerson({
              data: { otherId: current.other_id, reason, note: noteText, matchId: current.id },
            });
            if (result.ok) {
              setNote(t("reportDone"));
              setMatches((rows) => rows.filter((row) => row.id !== current.id));
              setActive(null);
              setMessages([]);
            }
            return result.ok;
          }}
        />
      )}
      <div className="mt-4 space-y-2">
        {messages.map((message) => (
          <div key={message.id} className="rounded-2xl bg-bg px-3 py-2">
            <p>{message.body}</p>
            {message.sender_id !== "me" && current && message.sender_id === current.other_id && (
              <button
                type="button"
                className="mt-1 text-xs text-muted"
                disabled={message.flagged}
                onClick={async () => {
                  const result = await flagMessage({ data: { messageId: message.id } });
                  if (!result.ok) return;
                  setMessages((rows) => rows.map((row) => (row.id === message.id ? { ...row, flagged: true } : row)));
                  setNote(t("flaggedNote"));
                }}
              >
                {message.flagged ? t("flagged") : t("flag")}
              </button>
            )}
          </div>
        ))}
      </div>
      <form
        className="mt-4 flex gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!active) return;
          const result = await sendMessage({ data: { matchId: active, body: draft } });
          if (result.ok) {
            setMessages((current) => [...current, { id: result.id, sender_id: "me", body: result.body }]);
            setDraft("");
          }
        }}
      >
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={t("messagePlaceholder")}
          className="min-h-11 flex-1 rounded-2xl border border-line px-3"
        />
        <button type="submit" className="min-h-11 rounded-full bg-ink px-4 text-bg">
          {t("sayHello")}
        </button>
      </form>
    </section>
  );
}
