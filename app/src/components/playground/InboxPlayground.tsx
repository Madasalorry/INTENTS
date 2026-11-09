/**
 * Design Playground only — Inbox page, Discovery style.
 *
 * A mock-data redesign of the Inbox in the visual language of the Discovery, You and Chat
 * playgrounds: dark rounded cards, a circular photo in a ring, name and place, the badge word as a
 * pill, and quiet actions. Variation A uses roomy cards and is the default; Variation B uses
 * compact rows. Either way a person's card opens in place to show their profile and the ways to
 * answer. Nothing here saves, fetches or reads the app: changes live in this component's state.
 *
 * Editable in the playground two ways: the app's own wording goes through `T` / `useT`, so the
 * sidebar's Copy and fonts panel edits it; and the sample can be changed from the settings icon
 * (rename each person, pick their badge word from the three locked words, bring everyone back).
 *
 * Rules kept (docs/15, docs/13): the recipient sees the badge word only, never a cost, balance,
 * count or score; no "new" markers, no countdowns, no "seen" or "read"; the list order is the
 * sample order (the hidden Inbox boost is never shown); the ring is the same for every badge (only
 * its tint differs, never a meter or a bigger effect for Strong interest); "Not for me" is quiet and
 * leaves a struck-through line in the Dismissed list; Block asks first and tells no one. Your own
 * cost appears only in your own reply sheet, which is the live `ExpressInterest` component.
 * Reuses the Discovery and Chat pieces. Controls are Radix; transitions use `motion`.
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui";
import { DismissedList, ExpressInterest, T, useT } from "@/components/screens";
import { MOCK_BALANCE, MOCK_INBOX } from "@/lib/playground/mock-data";
import { BadgePicker, TabBar, type Badge } from "./ChatPlayground";
import { CARD_CLASS, TopBar, type Variation } from "./DiscoveryPlayground";
import { arc, spring } from "./ring-geometry";
import { sectionKey } from "@/lib/playground/section-order";
import { DesignControls, SectionStack } from "./sections";

const CAPTION = "Design Playground only — Inbox page, Discovery style";
const BADGE_OF: Record<string, Badge> = {
  Interested: "levelStandard",
  "Highly interested": "levelHigh",
  "Strong interest": "levelStrong",
};
/** Tint only: the same ring and pill weight for every badge (docs/15 A6). */
const TINT: Record<Badge, { ring: string; pill: string }> = {
  levelStandard: { ring: "#7cc7ff", pill: "bg-sky-900/60 text-sky-100" },
  levelHigh: { ring: "#8f8cff", pill: "bg-indigo-900/60 text-indigo-100" },
  levelStrong: { ring: "#a96bff", pill: "bg-fuchsia-900/50 text-fuchsia-100" },
};

type Person = {
  id: string;
  name: string;
  age: number;
  city: string;
  photo: string;
  bio: string;
  interests: string[];
  badge: Badge;
};

const SAMPLE: Person[] = MOCK_INBOX.map((item) => ({
  id: item.interest_id,
  name: item.sender.display_name,
  age: item.sender.age,
  city: item.sender.city,
  photo: item.person.photos[0],
  bio: item.person.bio ?? "",
  interests: item.person.interests ?? [],
  badge: BADGE_OF[item.badge] ?? "levelStandard",
}));

/** A small photo in a plain ring. Decorative: no numbers, no labels. */
function MiniRing({ photo, tint, size }: { photo: string; tint: string; size: string }) {
  return (
    <div className="relative aspect-square shrink-0" style={{ width: size }}>
      <svg viewBox="0 0 260 260" aria-hidden className="absolute inset-0 h-full w-full">
        <circle
          cx="130"
          cy="130"
          r="112"
          fill="none"
          stroke="var(--color-line, #313849)"
          strokeWidth="14"
          opacity=".5"
        />
        <path
          d={arc(112, -150, 150, 1)}
          fill="none"
          stroke={tint}
          strokeWidth="14"
          strokeLinecap="round"
        />
      </svg>
      <img
        src={photo}
        alt=""
        className="absolute inset-[14%] size-[72%] rounded-full object-cover"
      />
    </div>
  );
}

type Actions = {
  onReply: () => void;
  onDismiss: () => void;
  onBlock: () => void;
  onReport: () => void;
};

/** The expanded part: the profile, then the ways to answer. Costs show only in your own reply sheet. */
function Details({ p, onReply, onDismiss, onBlock, onReport }: { p: Person } & Actions) {
  const t = useT();
  const quiet =
    "min-h-11 flex-1 rounded-full type-sm text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
  return (
    <div className="grid gap-3 pt-3">
      {p.bio && <p>{p.bio}</p>}
      {p.interests.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {p.interests.map((label, i) => (
            <li
              key={label}
              className={`rounded-full px-3 py-1 type-sm ${["bg-sky-900/60", "bg-rose-900/60", "bg-fuchsia-900/50", "bg-lime-900/50"][i % 4]}`}
            >
              {label}
            </li>
          ))}
        </ul>
      )}
      <ExpressInterest title={t("expressInterestBack")} balance={MOCK_BALANCE} onChoose={onReply} />
      <button
        type="button"
        onClick={onDismiss}
        className="min-h-11 rounded-full border border-line px-4 type-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <T k="notForMe" />
      </button>
      <div className="flex gap-2">
        <button type="button" onClick={onBlock} className={quiet}>
          <T k="block" />
        </button>
        <button type="button" onClick={onReport} className={quiet}>
          <T k="report" />
        </button>
      </div>
    </div>
  );
}

/** One received interest. Roomy in A, a compact row in B; it opens in place. */
function InterestCard({
  p,
  dense,
  open,
  onToggle,
  actions,
}: {
  p: Person;
  dense: boolean;
  open: boolean;
  onToggle: () => void;
  actions: Actions;
}) {
  const t = useT();
  const reduce = useReducedMotion();
  const tone = TINT[p.badge];
  return (
    <motion.li
      layout={!reduce}
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
      transition={reduce ? { duration: 0 } : spring}
      className={`${CARD_CLASS} ${dense ? "p-2.5" : "p-3.5"}`}
    >
      <div className="flex items-center gap-3">
        <MiniRing photo={p.photo} tint={tone.ring} size={dense ? "3rem" : "4.5rem"} />
        <div className="min-w-0 flex-1">
          <h2
            className={`truncate font-sans font-medium ${dense ? "text-lg" : "text-[1.35rem] leading-tight"}`}
          >
            {p.name}, {p.age}
          </h2>
          <p className="truncate type-sm text-muted">{p.city}</p>
          <p className={`mt-1 inline-block rounded-full px-2.5 py-0.5 type-sm ${tone.pill}`}>
            {t(p.badge)}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-label={`${t("openProfile")}: ${p.name}`}
          className="grid size-11 shrink-0 place-items-center rounded-full text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <motion.span
            animate={{ rotate: open ? 180 : 0 }}
            transition={reduce ? { duration: 0 } : spring}
          >
            <ChevronDown aria-hidden className="size-5" />
          </motion.span>
        </button>
      </div>
      {!dense && (
        <button type="button" onClick={onToggle} className="mt-1 min-h-11 type-sm text-muted">
          <T k="openProfile" />
        </button>
      )}
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={reduce ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={reduce ? { duration: 0 } : spring}
            className="overflow-hidden"
          >
            <Details p={p} {...actions} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

export function InboxPlayground() {
  const t = useT();
  const reduce = useReducedMotion();
  const [variation, setVariation] = useState<Variation>("A");
  const [people, setPeople] = useState<Person[]>(SAMPLE);
  const [dismissed, setDismissed] = useState<Person[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [blocking, setBlocking] = useState<Person | null>(null);
  const [design, setDesign] = useState(false);
  const [note, setNote] = useState("");
  const dense = variation === "B";
  const remove = (p: Person) => {
    setPeople((list) => list.filter((x) => x.id !== p.id));
    setOpenId(null);
  };
  return (
    <div className="flex min-h-full flex-col gap-2.5 px-[var(--page-padding,1rem)] pb-3 pt-1 text-ink">
      <TopBar variation={variation} onVariation={setVariation} caption={CAPTION}>
        <div className="grid gap-2 border-t border-line pt-2">
          <p className="type-xs text-muted">Edit the sample (playground only)</p>
          {SAMPLE.map((original) => {
            const current = people.find((x) => x.id === original.id) ?? original;
            return (
              <div key={original.id} className="grid gap-1">
                <input
                  aria-label={`Name for ${original.name}`}
                  className="min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  value={current.name}
                  onChange={(e) =>
                    setPeople((list) =>
                      list.map((x) => (x.id === original.id ? { ...x, name: e.target.value } : x)),
                    )
                  }
                />
                <BadgePicker
                  label={`Badge for ${original.name}`}
                  value={current.badge}
                  onChange={(badge) =>
                    setPeople((list) =>
                      list.map((x) => (x.id === original.id ? { ...x, badge } : x)),
                    )
                  }
                />
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setPeople(SAMPLE);
              setDismissed([]);
              setNote("");
            }}
            className="min-h-11 rounded-full border border-line px-4 type-sm text-ink"
          >
            Bring everyone back
          </button>
        </div>
        <DesignControls
          layoutKey={sectionKey("inbox", variation)}
          design={design}
          onDesign={setDesign}
        />
      </TopBar>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={variation}
          layout={!reduce}
          initial={reduce ? false : { opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.98 }}
          transition={reduce ? { duration: 0 } : spring}
          className="flex flex-col gap-3"
        >
          <SectionStack
            layoutKey={sectionKey("inbox", variation)}
            design={design}
            className="flex flex-col gap-3"
            sections={[
              {
                id: "list",
                label: "Received interests",
                node: (
                  <div className="flex flex-col gap-3">
                    <AnimatePresence initial={false}>
                      {note && (
                        <motion.p
                          role="status"
                          initial={reduce ? false : { opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          className="text-center type-sm text-muted"
                        >
                          {note}
                        </motion.p>
                      )}
                    </AnimatePresence>
                    {people.length === 0 ? (
                      <p className="py-6 text-center text-muted">
                        <T k="inboxEmpty" />
                      </p>
                    ) : (
                      <ul
                        aria-label="Received interests"
                        className={`flex flex-col ${dense ? "gap-2" : "gap-3"}`}
                      >
                        <AnimatePresence initial={false}>
                          {people.map((p) => (
                            <InterestCard
                              key={p.id}
                              p={p}
                              dense={dense}
                              open={openId === p.id}
                              onToggle={() => setOpenId(openId === p.id ? null : p.id)}
                              actions={{
                                onReply: () => {
                                  setNote(`Matched with ${p.name} (mock): it would open in Chat.`);
                                  remove(p);
                                },
                                onDismiss: () => {
                                  setDismissed((list) => [...list, p]);
                                  setNote("");
                                  remove(p);
                                },
                                onBlock: () => setBlocking(p),
                                onReport: () => setNote("Report form (mock): nothing was sent."),
                              }}
                            />
                          ))}
                        </AnimatePresence>
                      </ul>
                    )}
                  </div>
                ),
              },
              {
                id: "dismissed",
                label: "Dismissed list",
                node: (
                  <DismissedList
                    items={dismissed.map((p) => ({
                      interest_id: p.id,
                      sender: { profile_id: p.id, display_name: p.name, age: p.age, city: p.city },
                    }))}
                  />
                ),
              },
            ]}
          />
        </motion.div>
      </AnimatePresence>
      <TabBar active={0} />
      <ConfirmDialog
        open={blocking !== null}
        onOpenChange={(open) => !open && setBlocking(null)}
        title={t("blockConfirmTitle", { name: blocking?.name ?? "" })}
        body={t("blockConfirmBody")}
        confirmLabel={t("block")}
        cancelLabel={t("notNow")}
        onConfirm={() => {
          if (blocking) remove(blocking);
          setNote("Blocked (mock): nothing was changed.");
        }}
      />
    </div>
  );
}
