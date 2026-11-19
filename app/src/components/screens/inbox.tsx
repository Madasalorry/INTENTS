import { useState } from "react";
import { ConfirmDialog } from "@/components/ui";
import { ringArc } from "@/lib/ring-visual";
import { S } from "./style";
import { T } from "./copy-context";
import { useT } from "./copy-hooks";
import { IconSlot } from "./icon-slot";
import { ExpressInterest, type LevelChoose } from "./profile";

export function Quiet({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="min-h-11 flex-1 type-sm text-muted">
      {label}
    </button>
  );
}

export function ReportForm({
  name,
  onSubmit,
}: {
  name: string;
  onSubmit: (reason: string, note: string) => Promise<boolean>;
}) {
  const t = useT();
  const [reason, setReason] = useState("Spam");
  const [note, setNote] = useState("");
  const [done, setDone] = useState(false);
  const reasons = ["Spam", "Harassment", "Fake profile", "Other"];

  if (done)
    return (
      <p className="type-sm text-muted">
        <T k="reportDone" />
      </p>
    );

  return (
    <form
      className="mt-3 space-y-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const ok = await onSubmit(reason, note);
        if (ok) setDone(true);
      }}
    >
      <p className="type-sm font-semibold">
        <T k="reportTitle" vars={{ name }} />
      </p>
      <div className="flex flex-wrap gap-2">
        {reasons.map((item) => (
          <button
            key={item}
            type="button"
            className={`min-h-11 rounded-[var(--radius-full,9999px)] border border-line px-3 type-sm ${reason === item ? "bg-ink text-bg" : ""}`}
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
        className={S.textarea}
      />
      <button
        type="submit"
        className="min-h-11 rounded-[var(--radius-full,9999px)] bg-ink px-4 type-sm text-bg"
      >
        <T k="reportSubmit" />
      </button>
    </form>
  );
}

export type InboxItemView = {
  interest_id: string;
  badge: string;
  level: "standard" | "high" | "strong";
  sender: { profile_id: string; display_name: string; age: number; city: string; photo?: string | null };
};

const LEVEL_TINT: Record<"standard" | "high" | "strong", string> = {
  standard: "#7cc7ff",
  high: "#8f8cff",
  strong: "#a96bff",
};

function InboxRing({ photo, level }: { photo: string | null; level: "standard" | "high" | "strong" }) {
  return (
    <div aria-hidden className="relative size-16">
      <svg viewBox="0 0 260 260" className="absolute inset-0 h-full w-full">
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
          d={ringArc(112, -150, 150, 0)}
          fill="none"
          stroke={LEVEL_TINT[level]}
          strokeWidth="14"
          strokeLinecap="round"
        />
      </svg>
      {photo ? (
        <img src={photo} alt="" className="absolute inset-[14%] size-[72%] rounded-full object-cover" />
      ) : (
        <span className="absolute inset-[14%] size-[72%] rounded-full bg-surface" />
      )}
    </div>
  );
}

export type DismissedItemView = {
  interest_id: string;
  sender: { profile_id: string; display_name: string; age: number; city: string };
};

/** The people you dismissed: struck through, dark red, no actions. The other person is not told. */
export function DismissedList({ items }: { items: DismissedItemView[] }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="inbox-dismissed" className="space-y-2">
      <h2 id="inbox-dismissed" className="type-sm font-semibold text-muted">
        <T k="inboxDismissedTitle" />
      </h2>
      <p className="type-xs text-muted">
        <T k="inboxDismissedNote" />
      </p>
      <ul className="space-y-1">
        {items.map((item) => (
          <li
            key={item.interest_id}
            className="type-sm text-[var(--color-dismissed)] line-through decoration-[var(--color-dismissed)]"
          >
            {item.sender.display_name}, {item.sender.age} · {item.sender.city}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One received interest: who, the badge word, and the ways to answer. */
export function InboxCard({
  item,
  balance,
  note,
  reporting,
  onOpenProfile,
  onReply,
  onDismiss,
  onBlock,
  onReport,
  onReportSubmit,
}: {
  item: InboxItemView;
  /** Your own tokens left today, shown in your reply sheet only. */
  balance: number;
  note?: string;
  reporting: boolean;
  onOpenProfile: () => void;
  onReply: LevelChoose;
  onDismiss: () => void;
  onBlock: () => void;
  onReport: () => void;
  onReportSubmit: (reason: string, note: string) => Promise<boolean>;
}) {
  const t = useT();
  // Block asks first (docs/12 "Block confirm"); only the dialog's Block button blocks.
  const [confirmBlock, setConfirmBlock] = useState(false);
  return (
    <article className={S.cardPad}>
      {/* Redesign (owner 2026-11-10): photo in a plain decorative ring (no data), name, city, badge. */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenProfile}
          className="shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          aria-label={item.sender.display_name}
        >
          <InboxRing photo={item.sender.photo ?? null} level={item.level} />
        </button>
        <div className="min-w-0">
          <h2 className="font-display type-2xl">
            {item.sender.display_name}, {item.sender.age}
          </h2>
          <p className="type-sm text-muted">{item.sender.city}</p>
          <p className={`mt-1 bg-bg ${S.pillBase}`}>
            <IconSlot slot="interest" />
            {item.badge}
          </p>
        </div>
      </div>
      <button type="button" className="mt-2 min-h-11 type-sm text-muted" onClick={onOpenProfile}>
        <T k="openProfile" />
      </button>
      <div className="mt-4">
        <ExpressInterest title={t("expressInterestBack")} balance={balance} onChoose={onReply} />
      </div>
      {note && <p className="mt-2 type-sm text-muted">{note}</p>}
      <button type="button" className={`mt-2 ${S.secondary}`} onClick={onDismiss}>
        <T k="notForMe" />
      </button>
      <div className="mt-3 flex gap-2">
        <Quiet label={t("block")} onClick={() => setConfirmBlock(true)} />
        <Quiet label={t("report")} onClick={onReport} />
      </div>
      {reporting && <ReportForm name={item.sender.display_name} onSubmit={onReportSubmit} />}
      <ConfirmDialog
        open={confirmBlock}
        onOpenChange={setConfirmBlock}
        title={t("blockConfirmTitle", { name: item.sender.display_name })}
        body={t("blockConfirmBody")}
        confirmLabel={t("block")}
        cancelLabel={t("notNow")}
        onConfirm={onBlock}
      />
    </article>
  );
}
