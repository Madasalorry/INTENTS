import { useState } from "react";
import { ConfirmDialog } from "@/components/ui";
import { S } from "./style";
import { T } from "./copy-context";
import { useT } from "./copy-hooks";
import { IconSlot } from "./icon-slot";
import { ReportForm } from "./inbox";

export type ChatMatchView = {
  id: string;
  other_id: string;
  display_name: string;
  /** Your own level only. The other person's level is never sent (docs/13, owner decision 2026-11-09). */
  my_tier: "low" | "medium" | "high";
};
const TIER_KEY = { low: "tierLow", medium: "tierMedium", high: "tierHigh" } as const;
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
}) {
  const t = useT();
  // Block and Unmatch ask first (docs/12 "Block confirm", "Unmatch confirm").
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [confirmUnmatch, setConfirmUnmatch] = useState(false);
  return (
    <section className={S.cardPad}>
      <h2 className="font-display type-2xl">
        <T k="matchTitle" />
      </h2>
      <p className="type-sm text-muted">
        <T k="matchSub" />
      </p>
      <p className="mt-3 type-sm">{current?.display_name}</p>
      <p className="type-sm">
        <T k="youBadgeLine" vars={{ badge: current ? t(TIER_KEY[current.my_tier]) : "" }} />
      </p>
      <button type="button" className="mt-2 inline-flex min-h-11 items-center gap-1 type-sm text-muted" onClick={() => setConfirmBlock(true)}>
        <IconSlot slot="safety" />
        <T k="block" />
      </button>
      <button type="button" className="mt-2 ml-4 inline-flex min-h-11 items-center type-sm text-muted" onClick={() => setConfirmUnmatch(true)}>
        <T k="unmatch" />
      </button>
      <button type="button" className="mt-2 ml-4 inline-flex min-h-11 items-center type-sm text-muted" onClick={onReport}>
        <T k="report" />
      </button>
      {reporting && current && <ReportForm name={current.display_name} onSubmit={onReportSubmit} />}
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
      <div className="mt-4 space-y-2">
        {messages.map((message) => (
          <div key={message.id} className="rounded-[var(--radius-md,1rem)] bg-bg px-3 py-2">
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
        ))}
      </div>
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
          className="min-h-11 flex-1 rounded-[var(--radius-md,1rem)] border border-line px-3"
        />
        <button
          type="submit"
          className="min-h-11 rounded-[var(--radius-full,9999px)] bg-ink px-4 text-bg"
        >
          <IconSlot slot="send" />
          <T k="sayHello" />
        </button>
      </form>
    </section>
  );
}
