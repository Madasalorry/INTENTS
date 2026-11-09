import type { CopyKey } from "@/lib/copy";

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
