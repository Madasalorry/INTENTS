import { Fragment, useState, type ReactNode } from "react";
import { ConfirmDialog } from "@/components/ui";
import { S } from "./style";
import { T } from "./copy-context";
import { useLiveSectionOrder } from "./design-context";
import { useT } from "./copy-hooks";
import { IconSlot } from "./icon-slot";
import { ReportForm } from "./inbox";

export type ChatMatchView = {
  id: string;
  other_id: string;
  display_name: string;
  /** The other person's first photo (redesign 2026-11-10). */
  photo?: string | null;
  /** Your own level only. The other person's level is never sent (docs/13, owner decision 2026-11-09). */
  my_tier: "low" | "medium" | "high";
};
/** Safety actions as quiet pills (redesign); same three actions, each still asks first where it did. */
const CHIP =
  "inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-full,9999px)] border border-line px-3 type-sm text-muted";
const TIER_KEY = { low: "tierLow", medium: "tierMedium", high: "tierHigh" } as const;
/** Chat's parts and the playground sections each stands for ("chat:B"); the message box has none, so it stays last. */
const CHAT_SECTIONS = [
  { id: "match", from: ["match"] },
  { id: "actions", from: ["actions"] },
  { id: "messages", from: ["messages"] },
  { id: "composer", from: [] },
] as const;
export type ChatMessageView = { id: string; sender_id: string; body: string; flagged?: boolean };

/** An open match: who, your own level as Low / Medium / High, the messages, and the box to write in. */
export function ChatCard({
  current,
  messages,
  draft,
  reporting,
  onDraft,
  onSend,
  onBlock,
  onUnmatch,
  onReport,
  onReportSubmit,
  onFlag,
  onOpenProfile,
}: {
  current?: ChatMatchView;
  messages: ChatMessageView[];
  draft: string;
  reporting: boolean;
  onDraft: (value: string) => void;
  onSend: () => void;
  onBlock: () => void;
  onUnmatch: () => void;
  onReport: () => void;
  onReportSubmit: (reason: string, note: string) => Promise<boolean>;
  onFlag: (messageId: string) => void;
  /** Opens the other person's profile. Omit (or no photo) and the photo stays non-interactive. */
  onOpenProfile?: () => void;
}) {
  const t = useT();
  // Block and Unmatch ask first (docs/12 "Block confirm", "Unmatch confirm").
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [confirmUnmatch, setConfirmUnmatch] = useState(false);
  const order = useLiveSectionOrder("chat:B", CHAT_SECTIONS);
  // Design Playground only: the parts in the order saved in the playground ("chat:B"), with the message
  // box always last so a published design cannot make Chat hard to use. Built-in order when none.
  const parts: Record<string, ReactNode> = {
    match: (
      <>
        {/* Redesign (owner 2026-11-10): header with the other person's photo, your own tier as a pill. */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display type-2xl">
              <T k="matchTitle" />
            </h2>
            <p className="type-sm text-muted">
              <T k="matchSub" />
            </p>
            <p className="mt-3 type-sm">{current?.display_name}</p>
            <p className={`mt-1 bg-bg ${S.pillBase} type-sm`}>
              <T k="youBadgeLine" vars={{ badge: current ? t(TIER_KEY[current.my_tier]) : "" }} />
            </p>
          </div>
          {current?.photo &&
            (onOpenProfile ? (
              <button
                type="button"
                onClick={onOpenProfile}
                aria-label={`${t("openProfile")}: ${current.display_name}`}
                className="size-16 shrink-0 rounded-full border-2 border-accent transition-[border-width] duration-100 active:border-[5px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <img src={current.photo} alt="" className="size-full rounded-full object-cover" />
              </button>
            ) : (
              <img
                src={current.photo}
                alt=""
                className="size-16 shrink-0 rounded-full border-2 border-accent object-cover"
              />
            ))}
        </div>
      </>
    ),
    actions: (
      <>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={CHIP} onClick={() => setConfirmBlock(true)}>
            <IconSlot slot="safety" />
            <T k="block" />
          </button>
          <button type="button" className={CHIP} onClick={() => setConfirmUnmatch(true)}>
            <T k="unmatch" />
          </button>
          <button type="button" className={CHIP} onClick={onReport}>
            <T k="report" />
          </button>
        </div>
        {reporting && current && (
          <ReportForm name={current.display_name} onSubmit={onReportSubmit} />
        )}
      </>
    ),
    messages: (
      <div className="mt-4 space-y-2">
        {messages.map((message) => {
          const theirs = Boolean(current && message.sender_id === current.other_id);
          return (
            <div
              key={message.id}
              className={`max-w-[85%] rounded-[var(--radius-md,1rem)] px-3 py-2 ${
                theirs ? "mr-auto bg-bg" : "ml-auto bg-accent text-accent-ink"
              }`}
            >
              <p>{message.body}</p>
              {message.sender_id !== "me" && current && message.sender_id === current.other_id && (
                <button
                  type="button"
                  className="mt-1 inline-flex min-h-11 items-center type-xs text-muted"
                  disabled={message.flagged}
                  onClick={() => onFlag(message.id)}
                >
                  {message.flagged ? <T k="flagged" /> : <T k="flag" />}
                </button>
              )}
            </div>
          );
        })}
      </div>
    ),
    composer: (
      <form
        className="mt-4 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          onSend();
        }}
      >
        <input
          value={draft}
          onChange={(event) => onDraft(event.target.value)}
          placeholder={t("messagePlaceholder")}
          aria-label={t("messagePlaceholder")}
          className="min-h-11 flex-1 rounded-[var(--radius-full,9999px)] border border-line bg-bg px-4"
        />
        <button
          type="submit"
          className="inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-full,9999px)] bg-accent px-4 font-semibold text-accent-ink"
        >
          <IconSlot slot="send" />
          <T k="sayHello" />
        </button>
      </form>
    ),
  };
  return (
    <section className={S.cardPad}>
      {order.map((id) => (
        <Fragment key={id}>{parts[id]}</Fragment>
      ))}
      <ConfirmDialog
        open={confirmBlock}
        onOpenChange={setConfirmBlock}
        title={t("blockConfirmTitle", { name: current?.display_name ?? "" })}
        body={t("blockConfirmBody")}
        confirmLabel={t("block")}
        cancelLabel={t("notNow")}
        onConfirm={onBlock}
      />
      <ConfirmDialog
        open={confirmUnmatch}
        onOpenChange={setConfirmUnmatch}
        title={t("unmatchConfirmTitle", { name: current?.display_name ?? "" })}
        body={t("unmatchConfirmBody")}
        confirmLabel={t("unmatch")}
        cancelLabel={t("notNow")}
        onConfirm={onUnmatch}
      />
    </section>
  );
}
