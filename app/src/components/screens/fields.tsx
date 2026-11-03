import { GENDERS } from "@/lib/intents-profile";
import type { CopyKey } from "@/lib/copy";
import { Select } from "@/components/ui";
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

export function GenderSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useT();
  return (
    <Select
      label={<T k="fieldGender" />}
      value={value}
      onChange={onChange}
      options={[
        { value: "", label: t("selectSkip") },
        ...GENDERS.map((gender) => ({ value: gender, label: t(GENDER_LABEL[gender]) })),
      ]}
    />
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
    <Select
      label={label}
      value={value}
      onChange={onChange}
      options={options.map((option) => ({ value: option, label: option || t("selectSkip") }))}
    />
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
