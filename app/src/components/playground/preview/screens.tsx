import { useMemo, useState, type ReactNode } from "react";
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
  YouView,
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
  MOCK_MESSAGES,
  MOCK_NOTES,
  MOCK_ONBOARDING,
  MOCK_PEOPLE,
  MOCK_YOU,
  type MockPerson,
} from "@/lib/playground/mock-data";
import { usePlayground } from "@/lib/playground/store";
import type { ScreenId } from "@/lib/playground/types";

/** Wording and icon providers fed from the playground state. */
export function PreviewProviders({ children }: { children: ReactNode }) {
  const copy = usePlayground((s) => s.type.copy);
  const editing = usePlayground((s) => s.type.editing);
  const setCopy = usePlayground((s) => s.setCopy);
  const setId = usePlayground((s) => s.icons.setId);
  const overrides = usePlayground((s) => s.icons.overrides);

  const value = useMemo(
    () => ({
      t: (key: CopyKey, vars?: Record<string, string | number>) => {
        const template = copy[key];
        if (template == null) return baseT(key, vars);
        return vars
          ? template.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match))
          : template;
      },
      onEdit: editing ? (key: CopyKey, template: string) => setCopy(key, template) : undefined,
    }),
    [copy, editing, setCopy],
  );
  const set = getIconSet(setId);
  const render = useMemo(() => (slot: Parameters<typeof set.render>[0]) => set.render(slot, overrides[slot]), [set, overrides]);

  return (
    <CopyProvider value={value}>
      <IconProvider render={render}>{children}</IconProvider>
    </CopyProvider>
  );
}

const TAB_SCREENS: ScreenId[] = ["discover", "inbox", "chat", "you"];

/** One mock screen. Uses the real screen components with mock data; nothing is saved or sent. */
export function PreviewScreen({ screen }: { screen: ScreenId }) {
  const setScreen = usePlayground((s) => s.setScreen);
  const modules = usePlayground((s) => s.layout.modules);
  const tab = (TAB_SCREENS.includes(screen) ? screen : "discover") as Tab;

  if (screen === "landing") return <LandingView checking={false} framed />;
  if (screen === "onboarding") return <MockOnboarding />;

  return (
    <AppShell
      framed
      name={MOCK_YOU.name}
      balance={MOCK_BALANCE}
      notes={MOCK_NOTES}
      onDismissNote={() => undefined}
      tab={tab}
      onTab={(next) => setScreen(next)}
    >
      {screen === "discover" && <MockDiscover modules={modules} />}
      {screen === "inbox" && <MockInbox modules={modules} />}
      {screen === "chat" && <MockChat />}
      {screen === "you" && <MockYou modules={modules} />}
    </AppShell>
  );
}

type Modules = ReturnType<typeof usePlayground.getState>["layout"]["modules"];

function MockOnboarding() {
  const [form, setForm] = useState<OnboardingForm>(MOCK_ONBOARDING);
  return <OnboardingView form={form} onChange={setForm} onSubmit={() => undefined} />;
}

function cardOf(person: MockPerson, modules: Modules) {
  const { id: _id, badge: _badge, ...rest } = person;
  return { ...rest, modules };
}

function MockDiscover({ modules }: { modules: Modules }) {
  const [index, setIndex] = useState(0);
  const [note, setNote] = useState("");
  const person = MOCK_PEOPLE[index];
  return (
    <div className="space-y-3">
      <ProfileCardView
        key={person.id}
        card={cardOf(person, modules)}
        balance={MOCK_BALANCE}
        note={note}
        onChoose={() => setNote(baseT("interestSentNote"))}
        onOpenChat={() => undefined}
        onPass={() => setIndex((index + 1) % MOCK_PEOPLE.length)}
      />
      <BrowseNav
        index={index}
        total={MOCK_PEOPLE.length}
        onPrevious={() => setIndex(index - 1)}
        onNext={() => setIndex(index + 1)}
      />
    </div>
  );
}

function MockInbox({ modules }: { modules: Modules }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [reporting, setReporting] = useState<string | null>(null);
  const open = MOCK_INBOX.find((item) => item.sender.profile_id === openId);
  if (open) {
    return (
      <ProfileCardView
        card={cardOf(open.person, modules)}
        badge={open.badge}
        balance={MOCK_BALANCE}
        onBack={() => setOpenId(null)}
        onChoose={() => undefined}
        onOpenChat={() => undefined}
        onPass={() => setOpenId(null)}
      />
    );
  }
  return (
    <div className="space-y-4">
      {MOCK_INBOX.map((item) => (
        <InboxCard
          key={item.interest_id}
          item={item}
          reporting={reporting === item.interest_id}
          onOpenProfile={() => setOpenId(item.sender.profile_id)}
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
  return (
    <YouView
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
      onBio={setBio}
      onRest={setRest}
      onPrefs={setPrefs}
      onInterestsText={(value) => {
        setInterestsText(value);
        setRest({ ...rest, interests: value.split(",").map((item) => item.trim()).filter(Boolean) });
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
