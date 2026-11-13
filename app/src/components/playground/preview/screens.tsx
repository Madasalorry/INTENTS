import { useId, useMemo, useState, type ReactNode } from "react";
import { t as baseT, type CopyKey } from "@/lib/copy";
import {
  AppShell,
  BrowseNav,
  ChatCard,
  CopyProvider,
  IconProvider,
  InboxCard,
  LandingView,
  OnboardingView,
  ProfileCardView,
  SwipeBrowse,
  YouView,
  type BrowseNavVariant,
  type OnboardingForm,
  type Tab,
  type YouPrefs,
  type YouRest,
} from "@/components/screens";
import { getIconSet } from "@/lib/playground/icon-sets";
import {
  MOCK_BALANCE,
  MOCK_INBOX,
  MOCK_MATCH,
  MOCK_ALLOCATIONS,
  MOCK_MESSAGES,
  MOCK_NOTES,
  MOCK_ONBOARDING,
  MOCK_PEOPLE,
  MOCK_YOU,
  type MockPerson,
} from "@/lib/playground/mock-data";
import { usePlayground } from "@/lib/playground/store";
import { KitScreen } from "./kit-screen";
import { DiscoveryPlayground } from "../DiscoveryPlayground";
import { ChatPlayground } from "../ChatPlayground";
import { InboxPlayground } from "../InboxPlayground";
import { LandingPlayground } from "../LandingPlayground";
import { OnboardingPlayground } from "../OnboardingPlayground";
import { SignInPlayground } from "../SignInPlayground";
import { NoticePlayground } from "../NoticePlayground";
import { ExpressPlayground } from "../ExpressPlayground";
import { YouPlayground } from "../YouPlayground";
import type { PlaygroundState, ScreenId } from "@/lib/playground/types";

/**
 * Wording and icon providers fed from a playground state. The state is passed in, so the
 * "compare with live" frame can show the defaults beside the current design. Click-to-edit
 * wording only works on the interactive (current) frame.
 */
export function PreviewProviders({
  state,
  interactive = true,
  children,
}: {
  state: PlaygroundState;
  interactive?: boolean;
  children: ReactNode;
}) {
  const copy = state.type.copy;
  const editing = interactive && state.type.editing;
  const setCopy = usePlayground((s) => s.setCopy);
  const setId = state.icons.setId;
  const overrides = state.icons.overrides;

  const value = useMemo(
    () => ({
      t: (key: CopyKey, vars?: Record<string, string | number>) => {
        const template = copy[key];
        if (template == null) return baseT(key, vars);
        return vars
          ? template.replace(/\{(\w+)\}/g, (match, name: string) =>
              name in vars ? String(vars[name]) : match,
            )
          : template;
      },
      onEdit: editing ? (key: CopyKey, template: string) => setCopy(key, template) : undefined,
    }),
    [copy, editing, setCopy],
  );
  const size = usePlayground((s) => s.icons.size);
  const strokeWidth = usePlayground((s) => s.icons.strokeWidth);
  const set = getIconSet(setId);
  const render = useMemo(
    () => (slot: Parameters<typeof set.render>[0]) =>
      set.render(slot, overrides[slot], { size, strokeWidth }),
    [set, overrides, size, strokeWidth],
  );

  return (
    <CopyProvider value={value}>
      <IconProvider render={render}>{children}</IconProvider>
    </CopyProvider>
  );
}

const TAB_SCREENS: ScreenId[] = ["discover", "inbox", "chat", "you"];

/** One mock screen. Uses the real screen components with mock data; nothing is saved or sent. */
export function PreviewScreen({
  screen,
  modules,
  onScreen,
  inboxOpen,
  onInboxOpen,
}: {
  screen: ScreenId;
  modules: Modules;
  onScreen: (screen: ScreenId) => void;
  /** The received interest whose profile is open on the Inbox screen, or null for the list. */
  inboxOpen: string | null;
  onInboxOpen: (profileId: string | null) => void;
}) {
  const tab = (TAB_SCREENS.includes(screen) ? screen : "discover") as Tab;

  if (screen === "landing") return <LandingView checking={false} framed />;
  if (screen === "onboarding") return <MockOnboarding />;
  if (screen === "kit") return <KitScreen />;
  if (screen === "discovery") return <DiscoveryPlayground />;
  if (screen === "you-redesign") return <YouPlayground />;
  if (screen === "chat-redesign") return <ChatPlayground />;
  if (screen === "inbox-redesign") return <InboxPlayground />;
  if (screen === "landing-redesign") return <LandingPlayground />;
  if (screen === "onboarding-redesign") return <OnboardingPlayground />;
  if (screen === "signin-redesign") return <SignInPlayground />;
  if (screen === "notice-redesign") return <NoticePlayground />;
  if (screen === "express-redesign") return <ExpressPlayground />;

  return (
    <AppShell
      framed
      name={MOCK_YOU.name}
      balance={MOCK_BALANCE}
      notes={MOCK_NOTES}
      onDismissNote={() => undefined}
      tab={tab}
      onTab={(next) => onScreen(next)}
    >
      {screen === "discover" && <MockDiscover modules={modules} />}
      {screen === "inbox" && (
        <MockInbox modules={modules} openId={inboxOpen} onOpen={onInboxOpen} />
      )}
      {screen === "chat" && <MockChat />}
      {screen === "you" && <MockYou modules={modules} />}
    </AppShell>
  );
}

export type Modules = PlaygroundState["layout"]["modules"];

function MockOnboarding() {
  const [form, setForm] = useState<OnboardingForm>(MOCK_ONBOARDING);
  return <OnboardingView form={form} onChange={setForm} onSubmit={() => undefined} />;
}

function cardOf(person: MockPerson, modules: Modules) {
  const { id: _id, badge: _badge, ...rest } = person;
  return { ...rest, modules };
}

const BROWSE_VARIANTS: [BrowseNavVariant, string][] = [
  ["quiet", "Hidden"],
  ["icons", "Icons"],
  ["text", "Text"],
];

function MockDiscover({ modules }: { modules: Modules }) {
  const [index, setIndex] = useState(0);
  const [note, setNote] = useState("");
  const person = MOCK_PEOPLE[index];
  const previous = () => setIndex((i) => Math.max(0, i - 1));
  const next = () => setIndex((i) => Math.min(MOCK_PEOPLE.length - 1, i + 1));
  const [variant, setVariant] = useState<BrowseNavVariant>("quiet");
  const group = useId();
  return (
    <div className="space-y-3">
      {/* Playground only: compare the three Previous / Next styles before deciding PR 2. */}
      <fieldset className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <legend className="sr-only">Browse controls</legend>
        <span aria-hidden>Browse controls:</span>
        {BROWSE_VARIANTS.map(([value, label]) => (
          <label
            key={value}
            className={`inline-flex min-h-11 cursor-pointer items-center rounded-full border px-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
              variant === value ? "border-accent text-ink" : "border-line"
            }`}
          >
            <input
              type="radio"
              name={group}
              value={value}
              checked={variant === value}
              onChange={() => setVariant(value)}
              className="sr-only"
            />
            {label}
          </label>
        ))}
      </fieldset>
      {/* Swipe to browse (PR 1 demo): left for next, right for previous, browsing only. Previous /
          Next stays as the keyboard, screen-reader and no-swipe alternative. */}
      <SwipeBrowse
        index={index}
        total={MOCK_PEOPLE.length}
        onPrevious={previous}
        onNext={next}
        testId="swipe-browse"
      >
        <ProfileCardView
          key={person.id}
          card={cardOf(person, modules)}
          balance={MOCK_BALANCE}
          note={note}
          onChoose={() => setNote(baseT("interestSentNote"))}
          onOpenChat={() => undefined}
          onPass={() => setIndex((index + 1) % MOCK_PEOPLE.length)}
        />
      </SwipeBrowse>
      <BrowseNav
        variant={variant}
        index={index}
        total={MOCK_PEOPLE.length}
        onPrevious={previous}
        onNext={next}
      />
    </div>
  );
}

function MockInbox({
  modules,
  openId,
  onOpen,
}: {
  modules: Modules;
  openId: string | null;
  onOpen: (profileId: string | null) => void;
}) {
  const [reporting, setReporting] = useState<string | null>(null);
  const open = MOCK_INBOX.find((item) => item.sender.profile_id === openId);
  if (open) {
    return (
      <ProfileCardView
        card={cardOf(open.person, modules)}
        badge={open.badge}
        balance={MOCK_BALANCE}
        onBack={() => onOpen(null)}
        onChoose={() => undefined}
        onOpenChat={() => undefined}
        onPass={() => onOpen(null)}
      />
    );
  }
  return (
    <div className="space-y-4">
      {MOCK_INBOX.map((item) => (
        <InboxCard
          key={item.interest_id}
          balance={MOCK_BALANCE}
          item={item}
          reporting={reporting === item.interest_id}
          onOpenProfile={() => onOpen(item.sender.profile_id)}
          onReply={() => undefined}
          onDismiss={() => undefined}
          onBlock={() => undefined}
          onReport={() => setReporting(item.interest_id)}
          onReportSubmit={async () => true}
        />
      ))}
    </div>
  );
}

function MockChat() {
  const [draft, setDraft] = useState("");
  const [reporting, setReporting] = useState(false);
  return (
    <ChatCard
      current={MOCK_MATCH}
      messages={MOCK_MESSAGES}
      draft={draft}
      reporting={reporting}
      onDraft={setDraft}
      onSend={() => setDraft("")}
      onBlock={() => undefined}
      onUnmatch={() => undefined}
      onReport={() => setReporting(true)}
      onReportSubmit={async () => true}
      onFlag={() => undefined}
    />
  );
}

function MockYou({ modules }: { modules: Modules }) {
  const [screen, setScreen] = useState<"edit" | "preview">("preview");
  const [bio, setBio] = useState(MOCK_YOU.bio);
  const [rest, setRest] = useState<YouRest>(MOCK_YOU.rest);
  const [prefs, setPrefs] = useState<YouPrefs>(MOCK_YOU.prefs);
  const [interestsText, setInterestsText] = useState(MOCK_YOU.interestsText);
  // Casual wording: mock only. In the app it shows once the SAVED intent is Short-term or FWB;
  // here, set "Your intent" to Short-term or FWB to see it.
  const [casualStyle, setCasualStyle] = useState<string | null>(null);
  return (
    <YouView
      allocations={MOCK_ALLOCATIONS}
      screen={screen}
      onScreen={setScreen}
      name={MOCK_YOU.name}
      age={MOCK_YOU.age}
      city={MOCK_YOU.city}
      bio={bio}
      photos={MOCK_YOU.photos}
      rest={rest}
      prefs={prefs}
      interestsText={interestsText}
      note=""
      modules={modules}
      casual={{
        style: casualStyle,
        onOff: () => setCasualStyle(null),
        onStyle: setCasualStyle,
      }}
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
      onPrompt={(index, prompt) => {
        const prompts = [0, 1, 2].map((slot) => rest.prompts[slot] ?? { question: "", answer: "" });
        prompts[index] = prompt;
        setRest({ ...rest, prompts });
      }}
      onPickPhoto={() => undefined}
      onRemoveLastPhoto={() => undefined}
      onSave={() => undefined}
    />
  );
}
