import { GENDERS } from "@/lib/intents-profile";
import type { CopyKey } from "@/lib/copy";
import { S } from "./style";
import { T, useT } from "./copy-context";

export const GENDER_LABEL: Record<string, CopyKey> = {
  man: "genderMan",
  woman: "genderWoman",
  non_binary: "genderNonBinary",
  prefer_not: "genderPreferNot",
};
export const SHOW_ME_LABEL: Record<string, CopyKey> = {
  everyone: "showMeEveryone",
  men: "showMeMen",
  women: "showMeWomen",
  non_binary: "showMeNonBinary",
};

export function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block type-sm text-muted">
      {label}
      <input value={value} onChange={(event) => onChange(event.target.value)} className={S.input} />
    </label>
  );
}

export function GenderSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const t = useT();
  return (
    <label className="block type-sm text-muted">
      <T k="fieldGender" />
      <select value={value} onChange={(event) => onChange(event.target.value)} className={S.input}>
        <option value="">{t("selectSkip")}</option>
        {GENDERS.map((gender) => (
          <option key={gender} value={gender}>
            {t(GENDER_LABEL[gender])}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  const t = useT();
  return (
    <label className="block type-sm text-muted">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className={S.input}>
        {options.map((option) => (
          <option key={option || "none"} value={option}>
            {option || t("selectSkip")}
          </option>
        ))}
      </select>
    </label>
  );
}

export function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block type-sm text-muted">
      {label}
      <input
        type="number"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className={S.input}
      />
    </label>
  );
}
