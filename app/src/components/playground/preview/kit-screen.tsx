import { useState, type ReactNode } from "react";
import { GENDERS } from "@/lib/intents-profile";
import { MOCK_BALANCE, MOCK_PEOPLE, MOCK_YOU } from "@/lib/playground/mock-data";
import { ExpressInterest, GENDER_LABEL, S, useT } from "@/components/screens";
import { ConfirmDialog, Select, Switch, Tabs } from "@/components/ui";

/**
 * Playground "Kit" screen: the shared components in src/components/ui, inside the phone, with
 * the current design tokens and wording. Mock only: nothing is saved or sent.
 *
 * The Sheet and the confirms are the real ones the screens use, with their locked wording. The
 * small section headings and the Switch's sample label are playground text, not app wording:
 * there is no on/off setting in the app yet, so the Switch keeps a marked sample until one exists.
 */
export function KitScreen() {
  // Overlays open inside the phone: the device frame provides UiPortalProvider.
  return (
    <div className="flex flex-col gap-6 px-[var(--page-padding,1.25rem)] pb-6 pt-2 text-ink">
      <SheetDemo />
      <ConfirmDemo />
      <SelectDemo />
      <SwitchDemo />
      <TabsDemo />
    </div>
  );
}

function Part({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="type-xs uppercase tracking-[0.12em] text-muted">{name}</h2>
      {children}
    </section>
  );
}

/** The real Express interest sheet from the screens (profile.tsx), as Discover uses it. */
function SheetDemo() {
  const t = useT();
  const [note, setNote] = useState("");
  return (
    <Part name="Sheet">
      <ExpressInterest
        title={t("expressInterest")}
        balance={MOCK_BALANCE}
        onChoose={() => setNote(t("interestSentNote"))}
      />
      {note && (
        <p role="status" className={S.muted}>
          {note}
        </p>
      )}
    </Part>
  );
}

/** Both confirms the app uses: Block (Inbox, Chat) and Unmatch (Chat), with their locked wording. */
function ConfirmDemo() {
  const t = useT();
  const [open, setOpen] = useState<"block" | "unmatch" | null>(null);
  const name = MOCK_PEOPLE[0].name;
  const close = (next: boolean) => {
    if (!next) setOpen(null);
  };
  return (
    <Part name="ConfirmDialog">
      <div className="flex gap-[var(--space-sm,0.5rem)]">
        <button type="button" className={S.secondary} onClick={() => setOpen("block")}>
          {t("block")}
        </button>
        <button type="button" className={S.secondary} onClick={() => setOpen("unmatch")}>
          {t("unmatch")}
        </button>
      </div>
      <ConfirmDialog
        open={open === "block"}
        onOpenChange={close}
        title={t("blockConfirmTitle", { name })}
        body={t("blockConfirmBody")}
        confirmLabel={t("block")}
        cancelLabel={t("notNow")}
        onConfirm={() => undefined}
      />
      <ConfirmDialog
        open={open === "unmatch"}
        onOpenChange={close}
        title={t("unmatchConfirmTitle", { name })}
        body={t("unmatchConfirmBody")}
        confirmLabel={t("unmatch")}
        cancelLabel={t("notNow")}
        onConfirm={() => undefined}
      />
    </Part>
  );
}

function SelectDemo() {
  const t = useT();
  const [gender, setGender] = useState("");
  const options = [
    { value: "", label: t("selectSkip") },
    ...GENDERS.map((value) => ({ value, label: t(GENDER_LABEL[value]) })),
  ];
  return (
    <Part name="Select">
      <Select label={t("fieldGender")} value={gender} options={options} onChange={setGender} />
      <p className="type-xs text-muted">
        Stored value: <code>{JSON.stringify(gender)}</code>
      </p>
    </Part>
  );
}

function SwitchDemo() {
  const [on, setOn] = useState(false);
  return (
    <Part name="Switch">
      <Switch
        label="Sample setting"
        hint="Kit preview only. Not app wording."
        checked={on}
        onCheckedChange={setOn}
      />
    </Part>
  );
}

function TabsDemo() {
  const t = useT();
  const [view, setView] = useState<"edit" | "preview">("edit");
  return (
    <Part name="Tabs">
      <Tabs
        label="Edit or preview"
        value={view}
        onValueChange={setView}
        items={[
          {
            value: "edit",
            label: "edit",
            content: <p className={S.note}>{t("editIntro", { name: MOCK_YOU.name })}</p>,
          },
          {
            value: "preview",
            label: "preview",
            content: <p className={S.note}>{t("previewNote")}</p>,
          },
        ]}
      />
    </Part>
  );
}
