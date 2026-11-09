/**
 * Design Playground only — Chat page, Discovery style.
 *
 * A mock-data redesign of the Chat page in the visual language of the Discovery mockup: a dark
 * "It's a match" card, quiet Block / Unmatch / Report actions, glowing
 * message bubbles and a glowing composer. Variation A follows the mockup and is the default;
 * Variation B is a denser layout of the same elements. Nothing here saves, fetches or reads the
 * app: edits live in this component's state and are lost on reload.
 *
 * Editable in the playground two ways: the app's own wording (match title, actions, composer) goes
 * through `T` / `useT`, so the sidebar's Copy and fonts panel edits it; and the sample itself can be
 * changed here: tap a message to edit or remove it, send new ones, and use the settings icon to
 * rename the person and pick your own level (Low, Medium or High).
 *
 * Owner exception (2026-11-09), playground only: the card hides the other person's level and shows
 * your own as Low, Medium or High instead of a badge word. docs/13 says both people see both badges
 * at a match, and the badge words are locked (docs/12, docs/15 A6), so this must be settled in those
 * docs before it can go live. Rules kept: no costs or numbers, Block / Unmatch / Report are quiet and
 * ask before ending anything (docs/15 A11). The glow and gradients are decoration; they never mark a message as "read" or "seen".
 * Reuses the Discovery pieces (spring, card class, top bar). Controls are Radix; transitions use `motion`.
 */
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Compass, Heart, MessageSquare, Send, User } from "lucide-react";
import { ToggleGroup } from "radix-ui";
import { useState, type FormEvent } from "react";
import { ConfirmDialog } from "@/components/ui";
import { MOCK_MESSAGES, MOCK_PEOPLE } from "@/lib/playground/mock-data";
import { T, useT } from "@/components/screens";
import { CARD_CLASS, TopBar, type Variation } from "./DiscoveryPlayground";
import { spring } from "./ring-geometry";
import { sectionKey } from "@/lib/playground/section-order";
import { DesignControls, SectionStack } from "./sections";

type Msg = { id: string; mine: boolean; body: string };
export type Badge = "levelStandard" | "levelHigh" | "levelStrong";

const CAPTION = "Design Playground only — Chat page, Discovery style";
const BADGES: Badge[] = ["levelStandard", "levelHigh", "levelStrong"];
const BADGE_TONE: Record<"them" | "me", string> = {
  them: "bg-sky-900/60 text-sky-100",
  me: "bg-rose-900/50 text-rose-100",
};
const FIELD =
  "min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function BadgePicker({
  label,
  value,
  onChange,
  words,
}: {
  label: string;
  value: Badge;
  onChange: (b: Badge) => void;
  /** Show these words instead of the badge words (for example Low, Medium, High). */
  words?: Record<Badge, string>;
}) {
  const t = useT();
  return (
    <div className="grid gap-1">
      <p className="type-xs text-muted">{label}</p>
      <ToggleGroup.Root
        type="single"
        value={value}
        onValueChange={(next) => next && onChange(next as Badge)}
        aria-label={label}
        className="flex flex-wrap gap-1"
      >
        {BADGES.map((b) => (
          <ToggleGroup.Item
            key={b}
            value={b}
            className="min-h-11 rounded-full border border-line px-3 type-xs data-[state=on]:border-transparent data-[state=on]:bg-ink data-[state=on]:text-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {words ? words[b] : t(b)}
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
    </div>
  );
}

type Sample = { name: string; mine: Badge };

/** Your own level as a tier. The other person's level is not shown on this screen. */
const TIER: Record<Badge, string> = {
  levelStandard: "Low",
  levelHigh: "Medium",
  levelStrong: "High",
};

/** The "It's a match" card: title, line, the person, your own level as a tier, and the photo. */
function MatchCard({ s, compact }: { s: Sample; compact: boolean }) {
  return (
    <section className={`${CARD_CLASS} flex items-start justify-between gap-3 p-3.5`}>
      <div className="min-w-0">
        <h2 className="font-display type-2xl leading-tight">
          <T k="matchTitle" />
        </h2>
        {!compact && (
          <p className="type-sm text-muted">
            <T k="matchSub" />
          </p>
        )}
        <p
          className={`flex flex-wrap items-center gap-x-1.5 gap-y-1 ${compact ? "mt-1.5" : "mt-3"}`}
        >
          <span aria-hidden className="size-2 rounded-full bg-sky-400" />
          <span className="font-medium">{s.name}</span>
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1">
          <span aria-hidden className="size-2 rounded-full bg-rose-400" />
          <span className="font-medium">
            <T k="youBadgeLine" vars={{ badge: "" }} />
          </span>
          <span className={`rounded-full px-2.5 py-0.5 type-sm ${BADGE_TONE.me}`}>
            {TIER[s.mine]}
          </span>
        </p>
      </div>
      <img
        src={MOCK_PEOPLE[1].photos[0]}
        alt=""
        className={`shrink-0 rounded-full border-2 border-bg object-cover ${compact ? "size-10" : "size-16"}`}
      />
    </section>
  );
}

/** Block / Unmatch / Report: quiet pills (docs/15 A11). Block and Unmatch ask first. */
function Actions({
  onBlock,
  onUnmatch,
  onReport,
}: {
  onBlock: () => void;
  onUnmatch: () => void;
  onReport: () => void;
}) {
  const reduce = useReducedMotion();
  const pill =
    "min-h-11 rounded-full bg-surface/70 px-4 type-sm text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
  return (
    <div className="flex justify-center gap-2">
      {(
        [
          ["block", onBlock],
          ["unmatch", onUnmatch],
          ["report", onReport],
        ] as const
      ).map(([key, fn]) => (
        <motion.button
          key={key}
          type="button"
          whileTap={reduce ? undefined : { scale: 0.97 }}
          onClick={fn}
          className={pill}
        >
          <T k={key} />
        </motion.button>
      ))}
    </div>
  );
}

/** One message bubble. Tap it to edit; Enter saves, Escape cancels, and a Remove button deletes it. */
function Bubble({
  m,
  flat,
  editing,
  onEdit,
  onSave,
  onRemove,
}: {
  m: Msg;
  flat: boolean;
  editing: boolean;
  onEdit: () => void;
  onSave: (body: string | null) => void;
  onRemove: () => void;
}) {
  const reduce = useReducedMotion();
  const [draft, setDraft] = useState(m.body);
  const glow = flat ? "" : "shadow-[0_0_18px_rgba(251,113,133,.35),0_0_18px_rgba(96,165,250,.3)]";
  return (
    <motion.li
      layout={!reduce}
      initial={reduce ? false : { opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
      transition={reduce ? { duration: 0 } : spring}
      className={`flex ${m.mine ? "justify-end" : "justify-start"}`}
    >
      {editing ? (
        <div className="grid w-[85%] gap-1">
          <input
            autoFocus
            aria-label="Edit message"
            className={FIELD}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") onSave(draft.trim() || null);
              if (e.key === "Escape") onSave(null);
            }}
          />
          <div className="flex gap-2">
            <button
              type="button"
              className="min-h-11 rounded-full bg-ink px-4 type-sm text-bg"
              onClick={() => onSave(draft.trim() || null)}
            >
              Save
            </button>
            <button
              type="button"
              className="min-h-11 rounded-full border border-line px-4 type-sm text-muted"
              onClick={onRemove}
            >
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`${m.mine ? "Your" : "Their"} message: ${m.body}. Tap to edit.`}
          className={`max-w-[85%] rounded-full border border-sky-400/60 px-4 py-2.5 text-left text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${glow} ${
            m.mine
              ? "bg-gradient-to-r from-rose-500 to-blue-500"
              : "bg-gradient-to-r from-blue-500 to-rose-500"
          }`}
        >
          {m.body}
        </button>
      )}
    </motion.li>
  );
}

/** The glowing composer: a text box and the send button. */
function Composer({ onSend, compact }: { onSend: (body: string) => void; compact: boolean }) {
  const t = useT();
  const reduce = useReducedMotion();
  const [text, setText] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSend(text.trim() || t("sayHello"));
    setText("");
  };
  return (
    <form
      onSubmit={submit}
      className="flex items-center gap-2 rounded-full border border-line bg-surface/60 p-1.5"
    >
      <input
        aria-label={t("messagePlaceholder")}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t("messagePlaceholder")}
        className="min-h-11 min-w-0 flex-1 rounded-full border-2 border-sky-400/70 bg-bg px-4 text-ink placeholder:text-muted shadow-[0_0_14px_rgba(96,165,250,.35)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      />
      <motion.button
        type="submit"
        whileTap={reduce ? undefined : { scale: 0.97 }}
        aria-label={compact ? t("sayHello") : undefined}
        className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border-2 border-sky-400/70 bg-gradient-to-r from-rose-500 to-blue-500 px-4 font-medium text-white shadow-[0_0_14px_rgba(251,113,133,.4)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <Send aria-hidden className="size-4" />
        {!compact && <T k="sayHello" />}
      </motion.button>
    </form>
  );
}

/** The mockup's bottom bar, with icons. */
export function TabBar({ active = 0 }: { active?: number }) {
  const tabs = [
    { label: "Matches", Icon: Heart },
    { label: "Discover", Icon: Compass },
    { label: "Messages", Icon: MessageSquare },
    { label: "Profile", Icon: User },
  ];
  return (
    <nav
      aria-label="Mock navigation"
      className="mt-auto flex justify-around border-t border-line pt-2 type-xs text-muted"
    >
      {tabs.map(({ label, Icon }, i) => (
        <span
          key={label}
          className={`grid justify-items-center gap-0.5 ${i === active ? "text-ink" : ""}`}
        >
          <Icon aria-hidden className="size-5" />
          {label}
        </span>
      ))}
    </nav>
  );
}

export function ChatPlayground() {
  const t = useT();
  const reduce = useReducedMotion();
  const [variation, setVariation] = useState<Variation>("A");
  const [sample, setSample] = useState<Sample>({
    name: "Charlotte",
    mine: "levelHigh",
  });
  const [messages, setMessages] = useState<Msg[]>(
    MOCK_MESSAGES.map((m) => ({ id: m.id, mine: m.sender_id === "me", body: m.body })),
  );
  const [editing, setEditing] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"block" | "unmatch" | null>(null);
  const [note, setNote] = useState("");
  const [design, setDesign] = useState(false);
  const dense = variation === "B";
  const send = (body: string) =>
    setMessages((list) => [...list, { id: `m-${Date.now()}`, mine: true, body }]);
  return (
    <div className="flex min-h-full flex-col gap-2.5 px-[var(--page-padding,1rem)] pb-3 pt-1 text-ink">
      <TopBar variation={variation} onVariation={setVariation} caption={CAPTION}>
        <div className="grid gap-2 border-t border-line pt-2">
          <p className="type-xs text-muted">Edit the sample (playground only)</p>
          <label className="grid gap-1 type-xs text-muted">
            Their name
            <input
              className={FIELD}
              value={sample.name}
              onChange={(e) => setSample({ ...sample, name: e.target.value })}
            />
          </label>
          <BadgePicker
            label="Your level"
            words={TIER}
            value={sample.mine}
            onChange={(mine) => setSample({ ...sample, mine })}
          />
        </div>
        <DesignControls
          layoutKey={sectionKey("chat", variation)}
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
          className="flex min-h-0 flex-1 flex-col gap-2.5"
        >
          <SectionStack
            layoutKey={sectionKey("chat", variation)}
            design={design}
            className="flex min-h-0 flex-1 flex-col gap-2.5"
            sections={[
              {
                id: "match",
                label: "Match card",
                node: <MatchCard s={sample} compact={dense} />,
              },
              {
                id: "actions",
                label: "Block, Unmatch and Report",
                node: (
                  <div className="grid gap-2.5">
                    <Actions
                      onBlock={() => setConfirm("block")}
                      onUnmatch={() => setConfirm("unmatch")}
                      onReport={() => setNote("Report form (mock): nothing was sent.")}
                    />
                    <AnimatePresence>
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
                  </div>
                ),
              },
              {
                id: "messages",
                label: "Messages",
                node: (
                  <ul
                    aria-label="Messages"
                    className={`flex flex-1 flex-col justify-end gap-2.5 ${dense ? "type-sm" : ""}`}
                  >
                    <AnimatePresence initial={false}>
                      {messages.map((m) => (
                        <Bubble
                          key={m.id}
                          m={m}
                          flat={dense}
                          editing={editing === m.id}
                          onEdit={() => setEditing(m.id)}
                          onSave={(body) => {
                            if (body)
                              setMessages((list) =>
                                list.map((x) => (x.id === m.id ? { ...x, body } : x)),
                              );
                            setEditing(null);
                          }}
                          onRemove={() => {
                            setMessages((list) => list.filter((x) => x.id !== m.id));
                            setEditing(null);
                          }}
                        />
                      ))}
                    </AnimatePresence>
                  </ul>
                ),
              },
              {
                id: "composer",
                label: "Message box",
                node: <Composer onSend={send} compact={dense} />,
              },
            ]}
          />
        </motion.div>
      </AnimatePresence>
      <TabBar />
      <ConfirmDialog
        open={confirm === "block"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={t("blockConfirmTitle", { name: sample.name })}
        body={t("blockConfirmBody")}
        confirmLabel={t("block")}
        cancelLabel={t("notNow")}
        onConfirm={() => setNote("Blocked (mock): nothing was changed.")}
      />
      <ConfirmDialog
        open={confirm === "unmatch"}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={t("unmatchConfirmTitle", { name: sample.name })}
        body={t("unmatchConfirmBody")}
        confirmLabel={t("unmatch")}
        cancelLabel={t("notNow")}
        onConfirm={() => setNote("Unmatched (mock): nothing was changed.")}
      />
    </div>
  );
}
