import { useState } from "react";
import { ConfirmDialog } from "@/components/ui";
import { S } from "./style";
import { T } from "./copy-context";
import { useT } from "./copy-hooks";
import { IconSlot } from "./icon-slot";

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
        aria-label={t("reportPlaceholder")}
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
  /** Only tints the sender's photo ring (owner decision 2026-11-22). The cost is never sent. */
  level: "standard" | "high" | "strong";
  sender: { profile_id: string; display_name: string; age: number; city: string; photo?: string | null };
};

/** The ring colour for each level: one solid tone, never a meter or an arc (docs/15 A6). */
const LEVEL_RING: Record<InboxItemView["level"], string> = {
  standard: "var(--tier-low, #7cc7ff)",
  high: "var(--tier-medium, #8f8cff)",
  strong: "var(--tier-high, #a96bff)",
};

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
  note,
  reporting,
  onOpenProfile,
  onAccept,
  onDismiss,
  onBlock,
  onReport,
  onReportSubmit,
}: {
  item: InboxItemView;
  note?: string;
  reporting: boolean;
  onOpenProfile: () => void;
  onAccept: () => void;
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
        {item.sender.photo ? (
          <button
            type="button"
            onClick={onOpenProfile}
            className="shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            aria-label={`${t("openProfile")}: ${item.sender.display_name}`}
          >
            <span
              aria-hidden
              data-level={item.level}
              className="grid size-16 place-items-center rounded-full border-2 bg-bg p-0.5 transition-[border-width,padding] duration-100 active:border-[5px] active:p-0"
              style={{ borderColor: LEVEL_RING[item.level] }}
            >
              <img src={item.sender.photo} alt="" className="size-full rounded-full object-cover" />
            </span>
          </button>
        ) : (
          <span
            aria-hidden
            data-level={item.level}
            className="grid size-16 shrink-0 place-items-center rounded-full border-2 bg-bg p-0.5"
            style={{ borderColor: LEVEL_RING[item.level] }}
          >
            <span className="size-full rounded-full bg-surface" />
          </span>
        )}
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
      <div className="mt-4">
        {/* FREE_RSVP: accepting costs nothing; the incoming tier badge above is still shown. */}
        <button type="button" className={S.primary} onClick={onAccept}>
          <T k="acceptFree" />
        </button>
        <p className="mt-1 type-sm text-muted">
          <T k="acceptFreeNote" />
        </p>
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
