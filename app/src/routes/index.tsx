import { createFileRoute, Link } from "@tanstack/react-router";
import { Fragment, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { currentDeviceClass, setExit, startDwell, takeExit, trackEvent } from "@/lib/track-browser";
import { UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import {
  getMe,
  getPerson,
  listRefundNotes,
  dismissRefundNote,
  listDiscover,
  listInbox,
  listDismissed,
  listMatches,
  listAllocations,
  listMessages,
  flagMessage,
  reciprocate,
  acceptFree,
  saveProfile,
  acceptPrivacyNotice,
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
  setMode,
} from "@/lib/intents.functions";
import { PhotoViewer } from "@/components/ui";
import { isAiPhoto } from "@/lib/intents-photos";
import { CASUAL_INTENT } from "@/lib/intents-mode";
import { t } from "@/lib/copy";
import { LIVE_ICONS } from "@/lib/live-design";
import { usePublishedDesign } from "@/lib/use-published-design";
import { getIconSet } from "@/lib/playground/icon-sets";
import {
  AppShell,
  BrowseNav,
  DesignContext,
  SectionOrderContext,
  useLiveSectionOrder,
  IconProvider,
  ChatCard,
  DismissedList,
  InboxCard,
  LandingView,
  NoticeView,
  OnboardingView,
  ProfileCardView,
  YouView,
  DiscoverRing,
  S,
  StaticProfileRing,
  type IconSlotId,
  type OnboardingForm,
  type Tab,
  type YouPrefs,
  type YouRest,
} from "@/components/screens";

export const Route = createFileRoute("/")({ component: Home });

/**
 * Icon renderer for one set of choices. A choice the set does not have falls back to the set's
 * default for that slot, and any error draws nothing, so a bad design cannot crash a screen.
 */
const makeIconRenderer =
  (icons: {
    setId: string;
    overrides: Record<string, string | undefined>;
    size: number;
    strokeWidth: number;
  }) =>
  (slot: IconSlotId) => {
    try {
      return getIconSet(icons.setId).render(slot, icons.overrides[slot], {
        size: icons.size,
        strokeWidth: icons.strokeWidth,
      });
    } catch {
      return null;
    }
  };

/** The built-in live icons: the owner's chosen set, per-place choices, size and stroke (live-design.ts). */
const renderLiveIcon = makeIconRenderer(LIVE_ICONS);

function Home() {
  const { user, isPending } = useCurrentUserState();
  // Design Playground only: the design the owner published (built-in when none).
  const { modules: designModules, icons: publishedIcons, screens } = usePublishedDesign();
  const renderIcon = useMemo(
    () => (publishedIcons ? makeIconRenderer(publishedIcons) : renderLiveIcon),
    [publishedIcons],
  );
  return (
    <DesignContext.Provider value={designModules}>
      <SectionOrderContext.Provider value={screens}>
        {user ? (
          <IconProvider render={renderIcon}>
            <App />
          </IconProvider>
        ) : (
          <Landing checking={isPending} />
        )}
      </SectionOrderContext.Provider>
    </DesignContext.Provider>
  );
}

function Landing({ checking }: { checking: boolean }) {
  return (
    <LandingView
      checking={checking}
      start={(className, label) => (
        <Link to="/login" className={className}>
          {label}
        </Link>
      )}
    />
  );
}

function App() {
  const [tab, setTab] = useState<Tab>("discover");
  const [ready, setReady] = useState<boolean | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [balance, setBalance] = useState(10);
  const [name, setName] = useState("");
  const [notes, setNotes] = useState<{ id: string; text: string }[]>([]);
  const [demo, setDemo] = useState(false);
  const [autopilot, setAutopilot] = useState(false);
  const [forbidden, setForbidden] = useState(false);

  async function refreshMe() {
    const me = await getMe();
    setDemo(me.demoMode);
    setAutopilot(me.autopilot);
    setReady(Boolean(me.profile));
    setAccepted(me.noticeAccepted);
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

  // Measurement: the device class once per session, and each screen the person opens.
  useEffect(() => {
    if (ready !== null && !forbidden) trackEvent("session_context", currentDeviceClass());
  }, [ready, forbidden]);
  useEffect(() => {
    if (ready) trackEvent("screen_viewed", { screen: tab });
  }, [tab, ready]);

  if (forbidden) {
    return (
      <main className="mx-auto max-w-md px-6 py-16">
        <p className={`${S.note} text-muted`}>{t("notAllowed")}</p>
        <div className="mt-6">
          <UserButton />
        </div>
      </main>
    );
  }

  if (ready === null) {
    return (
      <main className="mx-auto max-w-md px-6 py-16">
        <p className={`${S.note} text-muted`}>{t("loadingAllowance")}</p>
      </main>
    );
  }
  // The privacy notice comes first, for new people and for anyone who has not yet agreed to this version.
  if (!accepted) return <NoticeGate onDone={refreshMe} />;
  if (!ready) return <Onboarding onDone={refreshMe} />;

  return (
    <AppShell
      name={name}
      balance={balance}
      demo={demo}
      autopilot={autopilot}
      notes={notes}
      onDismissNote={async (id) => {
        await dismissRefundNote({ data: { id } });
        setNotes((current) => current.filter((note) => note.id !== id));
      }}
      tab={tab}
      onTab={(next) => {
        setExit("tab");
        setTab(next);
      }}
      userSlot={<UserButton />}
    >
      {tab === "discover" && (
        <Discover balance={balance} onSpent={refreshMe} onMatched={() => setTab("chat")} />
      )}
      {tab === "inbox" && (
        <Inbox balance={balance} onMatched={() => setTab("chat")} onSpent={refreshMe} />
      )}
      {tab === "chat" && <Chat balance={balance} />}
      {tab === "you" && <You />}
    </AppShell>
  );
}

function NoticeGate({ onDone }: { onDone: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    trackEvent("screen_viewed", { screen: "onboarding" });
  }, []);
  return (
    <NoticeView
      busy={busy}
      error={error}
      userSlot={<UserButton />}
      onAccept={async () => {
        setBusy(true);
        setError("");
        try {
          await acceptPrivacyNotice();
          await onDone();
        } catch {
          setError(t("noticeError"));
        } finally {
          setBusy(false);
        }
      }}
    />
  );
}

function Onboarding({ onDone }: { onDone: () => Promise<void> }) {
  useEffect(() => {
    trackEvent("screen_viewed", { screen: "onboarding" });
  }, []);
  const [form, setForm] = useState<OnboardingForm>({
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
    <OnboardingView
      form={form}
      onChange={setForm}
      error={error}
      onSubmit={async () => {
        const result = await saveProfile({ data: form });
        if (!result.ok) {
          setError(t("onboardingError"));
          return;
        }
        await onDone();
      }}
    />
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

function OtherProfile({
  userId,
  interestId,
  position,
  list,
  balance,
  onBack,
  onSpent,
  onLeft,
  onMatched,
  onPhotos,
}: {
  userId: string;
  interestId?: string;
  /** Where this profile was in the list it was opened from (1 is first), for the event log. */
  position?: number;
  list?: "discover" | "inbox";
  balance: number;
  onBack?: () => void;
  onSpent: () => Promise<void>;
  onLeft: () => void;
  onMatched: () => void;
  /** Discover only: hands the person's full photo list up to the ring's viewer. */
  onPhotos?: (photos: string[]) => void;
}) {
  const [view, setView] = useState<Awaited<ReturnType<typeof getPerson>> | null>(null);
  const [note, setNote] = useState("");
  const [ringViewer, setRingViewer] = useState<number | null>(null);
  // The latest callback, read when the person arrives (an inline function must not refetch).
  const onPhotosRef = useRef(onPhotos);
  onPhotosRef.current = onPhotos;

  useEffect(() => {
    getPerson({ data: { userId, position, list } }).then((result) => {
      setView(result);
      if (result.ok) onPhotosRef.current?.(result.person.photos);
    });
  }, [userId, position, list]);

  // Measurement: how long the profile was on screen and what ended the view. Closing or
  // refreshing the tab cannot be timed; only leaving inside the app is.
  const shown = Boolean(view && view.ok);
  useEffect(() => {
    if (!shown) return;
    const dwell = startDwell();
    return () => {
      trackEvent("profile_exit", {
        profile_id: userId,
        dwell_ms: dwell.stop(),
        exit: takeExit(),
        ...(position ? { position } : {}),
        ...(list ? { list } : {}),
        ...(interestId ? { interest_id: interestId } : {}),
      });
    };
  }, [shown, userId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!view) return <p className={`${S.note} text-muted`}>{t("loadingProfile")}</p>;
  if (!view.ok) return <p className={`${S.note} text-muted`}>{t("profileUnavailable")}</p>;
  const person = view.person;
  const prompts = person.prompts as { question: string; answer: string }[];

  async function choose(level: "standard" | "high" | "strong") {
    // Wait for it (its failure is ignored) so the balance it records is read before the spend.
    if (!interestId)
      await noteChoiceOpened({ data: { profileId: userId, position, list } }).catch(
        () => undefined,
      );
    const result = interestId
      ? await reciprocate({ data: { interestId, level, position } })
      : await sendInterest({ data: { recipientId: userId, level, position, list } });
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
    setExit(interestId ? "reciprocate" : "interest");
    if (interestId) {
      // A reply spends tokens: refresh the balance before moving on, so the header is right.
      await onSpent().catch(() => undefined);
      onMatched();
    } else {
      setNote(t("interestSentNote"));
      await onSpent();
    }
  }

  async function acceptHere() {
    if (!interestId) return;
    const result = await acceptFree({ data: { interestId, position } });
    if (!result.ok) {
      setNote(t("didNotSend"));
      return;
    }
    setExit("reciprocate");
    onMatched();
  }

  return (
    <>
      {/* Only outside Discover: Discover already shows its own ring above this view, so this
          avoids a redundant second ring there (2026-11-16, static ring for the Inbox detail).
          The ring is a tap target that opens the full-screen photo viewer. */}
      {list !== "discover" && person.ring && (
        <button
          type="button"
          className="w-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          onClick={() => setRingViewer(0)}
          aria-label={t("photoViewerOpen", { name: person.display_name, n: 1, total: person.photos.length })}
        >
          <StaticProfileRing
            name={person.display_name}
            photo={person.photos[0] ?? null}
            parts={person.ring}
          />
        </button>
      )}
      <ProfileCardView
        card={{
          name: person.display_name,
          age: person.age,
          city: person.city,
          photos: list === "discover" ? [] : person.photos,
          bio: person.bio ?? "",
          intent: person.intent,
          heightCm: person.height_cm,
          kids: person.kids ?? "",
          smoking: person.smoking ?? "",
          drinking: person.drinking ?? "",
          prompts,
          interests: person.interests,
          line: t("distanceKm", { n: person.distance_km }),
          ...(list === "discover" && {
            modules: [
              { id: "intent", visible: true, look: "pill" },
              { id: "nameAge", visible: true, placement: "flow" },
              { id: "location", visible: true, placement: "flow", align: "center", scale: 1.25 },
            ],
          }),
        }}
        badge={view.badge ?? undefined}
        matchId={view.match_id}
        interestSent={Boolean(view.interest_sent)}
        balance={balance}
        note={note}
        onBack={
          onBack
            ? () => {
                setExit("back");
                onBack();
              }
            : undefined
        }
        onChoose={choose}
        {...(interestId ? { onAccept: acceptHere } : {})}
        onOpenChat={onMatched}
        onPass={async () => {
          if (interestId) await dismissInterest({ data: { interestId, position, list } });
          else await passPerson({ data: { userId, position, list } });
          setExit(interestId ? "dismiss" : "pass");
          onLeft();
        }}
      />
      {list !== "discover" && person.photos.length > 0 && (
        <PhotoViewer
          open={ringViewer != null}
          onOpenChange={(open) => { if (!open) setRingViewer(null); }}
          photos={person.photos}
          index={ringViewer ?? 0}
          onIndexChange={setRingViewer}
          name={person.display_name}
          closeLabel={t("photoViewerClose")}
          positionLabel={t("photoViewerPosition", { n: (ringViewer ?? 0) + 1, total: person.photos.length })}
          previousLabel={t("photoViewerPrevious")}
          nextLabel={t("photoViewerNext")}
        />
      )}
    </>
  );
}

function You() {
  const [bio, setBio] = useState("");
  const [name, setName] = useState("");
  const [age, setAge] = useState<number | null>(null);
  const [city, setCity] = useState("");
  const [note, setNote] = useState("");
  const [allocations, setAllocations] = useState<Awaited<ReturnType<typeof listAllocations>>>();
  const [rest, setRest] = useState<YouRest>({
    heightCm: null,
    kids: "",
    smoking: "",
    drinking: "",
    prompts: [],
    gender: "",
    interests: [],
  });
  const [interestsText, setInterestsText] = useState("");
  const [prefs, setPrefs] = useState<YouPrefs>({
    ageMin: 25,
    ageMax: 40,
    maxDistanceKm: 50,
    intent: "dating",
    intentDealbreaker: "",
    showMe: "everyone",
  });
  const [photos, setPhotos] = useState<string[]>([]);
  const [screen, setScreen] = useState<"edit" | "preview">("edit");
  // Casual wording (docs/12): the SAVED intent and style, as the server has them.
  const [savedIntent, setSavedIntent] = useState<string | null>(null);
  const [casualStyle, setCasualStyle] = useState<string | null>(null);
  const [casualBusy, setCasualBusy] = useState(false);
  const [casualError, setCasualError] = useState("");

  function syncMode(profile: { intent: string; copy_mode: string; casual_style: string | null }) {
    setSavedIntent(profile.intent);
    setCasualStyle(profile.copy_mode === "casual" ? profile.casual_style : null);
  }

  async function changeMode(mode: "standard" | "casual", style: string | null) {
    setCasualBusy(true);
    setCasualError("");
    try {
      const result = await setMode({ data: { mode, style } });
      if (result.ok) setCasualStyle(result.casual_style);
      else setCasualError(t("noticeError"));
    } catch {
      setCasualError(t("noticeError"));
    } finally {
      setCasualBusy(false);
    }
  }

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
      syncMode(profile);
    });
    listAllocations()
      .then(setAllocations)
      .catch(() => setAllocations(undefined));
  }, []);

  function setPrompt(index: number, prompt: { question: string; answer: string }) {
    const prompts = [0, 1, 2].map((slot) => rest.prompts[slot] ?? { question: "", answer: "" });
    prompts[index] = prompt;
    setRest({ ...rest, prompts });
  }

  async function pickPhoto(event: ChangeEvent<HTMLInputElement>) {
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
  }

  async function save() {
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
    // A saved intent change resets casual mode on the server; show what it now holds.
    if (preferences.ok) {
      const me = await getMe().catch(() => null);
      if (me?.profile) syncMode(me.profile);
    }
  }

  return (
    <YouView
      allocations={allocations}
      screen={screen}
      onScreen={setScreen}
      name={name}
      age={age}
      city={city}
      bio={bio}
      photos={photos}
      rest={rest}
      prefs={prefs}
      interestsText={interestsText}
      note={note}
      onBio={setBio}
      onRest={setRest}
      onPrefs={setPrefs}
      onInterestsText={(value) => {
        setInterestsText(value);
        setRest({
          ...rest,
          interests: value
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
        });
      }}
      onPrompt={setPrompt}
      onPickPhoto={pickPhoto}
      onRemoveLastPhoto={async () => {
        const next = photos.slice(0, -1);
        const result = await savePhotos({ data: { photos: next } });
        if (result.ok) setPhotos(result.photos);
      }}
      onSave={save}
      casual={
        savedIntent === CASUAL_INTENT
          ? {
              style: casualStyle,
              busy: casualBusy,
              error: casualError,
              onOff: () => changeMode("standard", null),
              onStyle: (style) => changeMode("casual", style),
            }
          : undefined
      }
    />
  );
}

/** Discover's parts and the playground sections each stands for ("discovery:A"); Previous / Next has none. */
const DISCOVER_SECTIONS = [
  { id: "ring", from: ["ring"] },
  { id: "profile", from: ["card", "level"] },
  { id: "nav", from: [] },
] as const;

/** Inbox's parts and the playground sections each stands for ("inbox:A"). */
const INBOX_SECTIONS = [
  { id: "list", from: ["list"] },
  { id: "dismissed", from: ["dismissed"] },
] as const;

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

  // Design Playground only: the parts in the order saved in the playground (built-in order when none).
  const order = useLiveSectionOrder("discovery:A", DISCOVER_SECTIONS);
  const [discoverGallery, setDiscoverGallery] = useState<number | null>(null);
  // The ring opens every photo of the person on show, not just the one in the ring.
  const [galleryOf, setGalleryOf] = useState<{ id: string; photos: string[] } | null>(null);

  // Browse without spending: Previous/Next only move through the loaded list.
  const [position, setPosition] = useState(0);
  const index = Math.min(position, Math.max(items.length - 1, 0));
  const person = items[index];
  if (incomplete === "photo") {
    return <p className={`${S.note} text-muted`}>{t("discoverNeedsPhoto")}</p>;
  }
  if (!person) return <p className={`${S.note} text-muted`}>{t("discoverEmpty")}</p>;

  const removeCurrent = () => setItems((current) => current.filter((_, i) => i !== index));

  const discoverPhotos =
    galleryOf?.id === person.user_id && galleryOf.photos.length
      ? galleryOf.photos
      : person.photo
        ? [person.photo]
        : [];

  const parts: Record<string, ReactNode> = {
    ring: (
      <button
        key={`ring-${person.user_id}`}
        type="button"
        className="w-full px-[15px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        aria-label={t("photoViewerOpen", { name: person.display_name, n: 1, total: discoverPhotos.length || 1 })}
        disabled={!person.photo}
      >
        <DiscoverRing
          name={person.display_name}
          photo={person.photo}
          parts={person.ring}
          onPhotoClick={() => setDiscoverGallery(0)}
        />
        {isAiPhoto(person.photo) && <span className="block text-center text-xs text-muted">{t("aiPhotoLabel")}</span>}
      </button>
    ),
    profile: (
      <OtherProfile
        key={person.user_id}
        userId={person.user_id}
        position={index + 1}
        list="discover"
        balance={balance}
        onSpent={async () => {
          removeCurrent();
          await onSpent();
        }}
        onLeft={removeCurrent}
        onMatched={onMatched}
        onPhotos={(photos) => setGalleryOf({ id: person.user_id, photos })}
      />
    ),
    nav:
      items.length > 1 ? (
        <BrowseNav
          index={index}
          total={items.length}
          onPrevious={() => {
            setExit("previous");
            setPosition(index - 1);
          }}
          onNext={() => {
            setExit("next");
            setPosition(index + 1);
          }}
        />
      ) : null,
  };

  return (
    <>
      <div className="w-full space-y-[var(--preset-gap,0.75rem)]">
        {order.map((id) => (
          <Fragment key={id}>{parts[id]}</Fragment>
        ))}
      </div>
      {discoverPhotos.length > 0 && (
        <PhotoViewer
          open={discoverGallery != null}
          onOpenChange={(open) => { if (!open) setDiscoverGallery(null); }}
          photos={discoverPhotos}
          index={discoverGallery ?? 0}
          onIndexChange={setDiscoverGallery}
          name={person.display_name}
          closeLabel={t("photoViewerClose")}
          positionLabel={t("photoViewerPosition", { n: (discoverGallery ?? 0) + 1, total: discoverPhotos.length })}
          previousLabel={t("photoViewerPrevious")}
          nextLabel={t("photoViewerNext")}
        />
      )}
    </>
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
  const [dismissed, setDismissed] = useState<Awaited<ReturnType<typeof listDismissed>>["items"]>(
    [],
  );

  // Design Playground only: the parts in the order saved in the playground (built-in order when none).
  const inboxOrder = useLiveSectionOrder("inbox:A", INBOX_SECTIONS);

  useEffect(() => {
    listInbox().then((result) => setItems(result.items));
    listDismissed().then((result) => setDismissed(result.items));
  }, []);

  // "Not for me" from the card or from the opened profile: the person moves to the Dismissed list.
  const dismissNow = (item: (typeof items)[number]) =>
    setDismissed((current) => [{ interest_id: item.interest_id, sender: item.sender }, ...current]);

  if (!items.length)
    return (
      <div className="space-y-[var(--preset-gap,1.5rem)]">
        <p className={`${S.note} text-muted`}>{t("inboxEmpty")}</p>
        <DismissedList items={dismissed} />
      </div>
    );
  const open = items.find((item) => item.sender.profile_id === openId);
  if (open) {
    return (
      <OtherProfile
        userId={open.sender.profile_id}
        interestId={open.interest_id}
        position={items.indexOf(open) + 1}
        list="inbox"
        balance={balance}
        onBack={() => setOpenId(null)}
        onSpent={onSpent}
        onLeft={() => {
          dismissNow(open);
          setItems((current) => current.filter((row) => row.interest_id !== open.interest_id));
          setOpenId(null);
        }}
        onMatched={onMatched}
      />
    );
  }

  async function accept(interestId: string, position: number) {
    const result = await acceptFree({ data: { interestId, position } });
    if (!result.ok) {
      setNote(t("didNotSend"));
      return;
    }
    // Free accept: no tokens move, so no balance refresh is needed.
    onMatched();
  }

  const drop = (interestId: string) =>
    setItems((current) => current.filter((row) => row.interest_id !== interestId));

  const inboxParts: Record<string, ReactNode> = {
    list: items.map((item, index) => (
      <InboxCard
        key={item.interest_id}
        item={item}
        note={note}
        reporting={reporting === item.interest_id}
        onOpenProfile={() => {
          // The recipient opened the sender's profile (the card lists it; opening is a choice).
          noteInterestOpened({ data: { interestId: item.interest_id } });
          setOpenId(item.sender.profile_id);
        }}
        onAccept={() => accept(item.interest_id, index + 1)}
        onDismiss={async () => {
          const result = await dismissInterest({
            data: { interestId: item.interest_id, position: index + 1, list: "inbox" },
          });
          if (result.ok) {
            dismissNow(item);
            drop(item.interest_id);
          }
        }}
        onBlock={async () => {
          const result = await blockPerson({ data: { otherId: item.sender.profile_id } });
          if (result.ok) drop(item.interest_id);
        }}
        onReport={() => setReporting(item.interest_id)}
        onReportSubmit={async (reason, noteText) => {
          const result = await reportPerson({
            data: {
              otherId: item.sender.profile_id,
              reason,
              note: noteText,
              interestId: item.interest_id,
            },
          });
          if (result.ok) drop(item.interest_id);
          return result.ok;
        }}
      />
    )),
    dismissed: <DismissedList items={dismissed} />,
  };
  return (
    <div className="space-y-[var(--preset-gap,1rem)]">
      {inboxOrder.map((id) => (
        <Fragment key={id}>{inboxParts[id]}</Fragment>
      ))}
    </div>
  );
}

function Chat({ balance }: { balance: number }) {
  const [matches, setMatches] = useState<Awaited<ReturnType<typeof listMatches>>["items"]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [messages, setMessages] = useState<
    { id: string; sender_id: string; body: string; flagged?: boolean }[]
  >([]);
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");
  const [reporting, setReporting] = useState(false);
  // The other person's profile, opened from their photo. They're already matched, so the profile's
  // own action area shows "Open chat" (never Express interest/Accept/Not for me); tapping it, Back
  // or the edge-swipe all just return here, same chat.
  const [viewingProfile, setViewingProfile] = useState(false);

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

  if (!matches.length) return <p className={`${S.note} text-muted`}>{note || t("chatEmpty")}</p>;

  const current = matches.find((item) => item.id === active);

  const leave = (matchId: string | null) => {
    setMatches((rows) => rows.filter((item) => item.id !== matchId));
    setActive(null);
    setMessages([]);
  };

  if (viewingProfile && current) {
    const backToChat = () => setViewingProfile(false);
    return (
      <OtherProfile
        userId={current.other_id}
        balance={balance}
        onBack={backToChat}
        onSpent={async () => {}}
        onLeft={backToChat}
        onMatched={backToChat}
      />
    );
  }

  return (
    <ChatCard
      onOpenProfile={() => setViewingProfile(true)}
      current={current}
      messages={messages}
      draft={draft}
      reporting={reporting}
      onDraft={setDraft}
      onBlock={async () => {
        const otherId = matches.find((item) => item.id === active)?.other_id;
        if (!otherId) return;
        const result = await blockPerson({ data: { otherId, context: "match" } });
        if (result.ok) leave(active);
      }}
      onUnmatch={async () => {
        if (!active) return;
        const result = await unmatch({ data: { matchId: active } });
        if (result.ok) {
          setNote(t("chatRemoved"));
          leave(active);
        }
      }}
      onReport={() => setReporting(true)}
      onReportSubmit={async (reason, noteText) => {
        if (!current) return false;
        const result = await reportPerson({
          data: { otherId: current.other_id, reason, note: noteText, matchId: current.id },
        });
        if (result.ok) {
          setNote(t("reportDone"));
          leave(current.id);
        }
        return result.ok;
      }}
      onFlag={async (messageId) => {
        const result = await flagMessage({ data: { messageId } });
        if (!result.ok) return;
        setMessages((rows) =>
          rows.map((row) => (row.id === messageId ? { ...row, flagged: true } : row)),
        );
        setNote(t("flaggedNote"));
      }}
      onSend={async () => {
        if (!active) return;
        const result = await sendMessage({ data: { matchId: active, body: draft } });
        if (result.ok) {
          setMessages((rows) => [...rows, { id: result.id, sender_id: "me", body: result.body }]);
          setDraft("");
        }
      }}
    />
  );
}
