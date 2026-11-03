import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { GENDERS } from "@/lib/intents-profile";
import { MOCK_BALANCE, MOCK_PEOPLE, MOCK_YOU } from "@/lib/playground/mock-data";
import { GENDER_LABEL, S, useT } from "@/components/screens";
import {
  ConfirmDialog,
  Select,
  Sheet,
  SheetClose,
  Switch,
  Tabs,
  UiPortalProvider,
} from "@/components/ui";

type Level = "standard" | "high" | "strong";

/**
 * Playground "Kit" screen: the shared components in src/components/ui, inside the phone, with
 * the current design tokens and wording. Mock only: nothing is saved or sent.
 *
 * App wording comes from `t("key")`. The small section headings and the Switch's sample label
 * are playground text, not app wording (there is no on/off setting in the app yet).
 */
export function KitScreen() {
  // Overlays open inside this phone's screen (the element carrying the tokens).
  const anchor = useRef<HTMLDivElement>(null);
  const [screen, setScreen] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    setScreen(anchor.current?.closest<HTMLElement>("[data-preview-scope]") ?? null);
  }, []);

  return (
    <UiPortalProvider container={screen}>
      <div
        ref={anchor}
        className="flex flex-col gap-6 px-[var(--page-padding,1.25rem)] pb-6 pt-2 text-ink"
      >
        <SheetDemo />
        <ConfirmDemo />
        <SelectDemo />
        <SwitchDemo />
        <TabsDemo />
      </div>
    </UiPortalProvider>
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

function SheetDemo() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [level, setLevel] = useState<Level | null>(null);
  const [note, setNote] = useState("");
  const levels: { id: Level; label: string; cost: string }[] = [
    { id: "standard", label: t("levelStandard"), cost: t("costStandard") },
    { id: "high", label: t("levelHigh"), cost: t("costHigh") },
    { id: "strong", label: t("levelStrong"), cost: t("costStrong") },
  ];
  return (
    <Part name="Sheet">
      <button
        type="button"
        className={S.primary}
        onClick={() => {
          setLevel(null);
          setNote("");
          setOpen(true);
        }}
      >
        {t("expressInterest")}
      </button>
      {note && (
        <p role="status" className={S.muted}>
          {note}
        </p>
      )}
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={t("expressInterest")}
        description={t("tokensLeftToday", { n: MOCK_BALANCE })}
      >
        <div className="flex flex-col gap-2">
          {levels.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={level === item.id}
              onClick={() => setLevel(item.id)}
              className={`${S.choice} w-full text-left aria-pressed:border-accent`}
            >
              <span>{item.label}</span>
              <span className={S.muted}>{item.cost}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={!level}
          className={`${S.primary} disabled:opacity-50`}
          onClick={() => {
            setOpen(false);
            setNote(t("interestSentNote"));
          }}
        >
          {t("sendInterest")}
        </button>
        <SheetClose>
          <button type="button" className={S.secondary}>
            {t("notNow")}
          </button>
        </SheetClose>
      </Sheet>
    </Part>
  );
}

function ConfirmDemo() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const name = MOCK_PEOPLE[0].name;
  return (
    <Part name="ConfirmDialog">
      <button type="button" className={S.secondary} onClick={() => setOpen(true)}>
        {t("block")}
      </button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t("blockConfirmTitle", { name })}
        body={t("blockConfirmBody")}
        confirmLabel={t("block")}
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
