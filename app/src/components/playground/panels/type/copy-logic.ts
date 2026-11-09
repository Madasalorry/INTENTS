import { COPY, type CopyKey } from "@/lib/copy";

export type CopyGroupId =
  "landing" | "onboarding" | "discover" | "inbox" | "chat" | "you" | "general";

export const COPY_GROUPS: { id: CopyGroupId; label: string }[] = [
  { id: "landing", label: "Landing and sign-in" },
  { id: "onboarding", label: "Onboarding" },
  { id: "discover", label: "Discover and profiles" },
  { id: "inbox", label: "Inbox" },
  { id: "chat", label: "Chat and matches" },
  { id: "you", label: "You (own profile)" },
  { id: "general", label: "General" },
];

/** Keys whose wording is locked by docs/12_COPY_RULES.md: the three badge words. */
export const LOCKED_KEYS: readonly CopyKey[] = ["levelStandard", "levelHigh", "levelStrong"];

const GROUP_RULES: { group: CopyGroupId; prefixes: string[]; keys?: string[] }[] = [
  {
    group: "landing",
    prefixes: ["landing", "login", "forgot", "reset", "devMode"],
    keys: ["appName", "backToSignIn", "notAllowed"],
  },
  {
    group: "onboarding",
    prefixes: ["onboarding"],
    keys: ["fieldName", "fieldAge", "fieldCity", "fieldIntent"],
  },
  {
    group: "discover",
    prefixes: ["discover", "level", "cost"],
    keys: [
      "galleryInitialFallback",
      "heightCm",
      "smokingLine",
      "drinkingLine",
      "distanceKm",
      "interestsLine",
      "loadingProfile",
      "profileUnavailable",
      "back",
      "openChat",
      "interestSent",
      "interestSentNote",
      "tokensLeftToday",
      "notEnoughToday",
      "alreadySent",
      "didNotSend",
      "notForMe",
    ],
  },
  {
    group: "inbox",
    prefixes: ["inbox", "report"],
    keys: ["openProfile", "expressInterestBack", "block"],
  },
  {
    group: "chat",
    prefixes: ["chat", "match"],
    keys: [
      "youBadgeLine",
      "tierLow",
      "tierMedium",
      "tierHigh",
      "unmatch",
      "flagged",
      "flag",
      "flaggedNote",
      "messagePlaceholder",
      "sayHello",
    ],
  },
  {
    group: "you",
    prefixes: [
      "you",
      "preview",
      "edit",
      "photo",
      "addPhoto",
      "removeLastPhoto",
      "field",
      "select",
      "whoYouSee",
      "dealbreaker",
      "gender",
      "showMe",
      "interests",
      "save",
      "prompt",
      "check",
    ],
  },
];

/** The sidebar group a copy key belongs to. Anything unlisted lands in General. */
export function groupOf(key: string): CopyGroupId {
  for (const rule of GROUP_RULES) {
    if (rule.keys?.includes(key)) return rule.group;
  }
  for (const rule of GROUP_RULES) {
    if (rule.prefixes.some((prefix) => key.startsWith(prefix))) return rule.group;
  }
  return "general";
}

export const COPY_KEYS = Object.keys(COPY.standard) as CopyKey[];

export function defaultText(key: CopyKey): string {
  return COPY.standard[key];
}

/** Distinct `{name}` placeholders in a template, in order of first use. */
export function placeholdersOf(text: string): string[] {
  const found: string[] = [];
  for (const match of text.matchAll(/\{(\w+)\}/g)) {
    if (!found.includes(match[1])) found.push(match[1]);
  }
  return found;
}

/** Placeholders the default wording has that the edited text dropped. */
export function missingPlaceholders(key: CopyKey, text: string): string[] {
  const have = placeholdersOf(text);
  return placeholdersOf(defaultText(key)).filter((name) => !have.includes(name));
}

/** Placeholders the edited text uses that the screen never fills in. */
export function unknownPlaceholders(key: CopyKey, text: string): string[] {
  const known = placeholdersOf(defaultText(key));
  return placeholdersOf(text).filter((name) => !known.includes(name));
}

export function isLocked(key: CopyKey): boolean {
  return LOCKED_KEYS.includes(key);
}

export type CopyGroup = { id: CopyGroupId; label: string; keys: CopyKey[] };

/** Every copy key, grouped, optionally narrowed by a search over the key, default and current text. */
export function buildGroups(
  overrides: Partial<Record<CopyKey, string>>,
  query: string,
): CopyGroup[] {
  const q = query.trim().toLowerCase();
  const groups: CopyGroup[] = COPY_GROUPS.map((group) => ({ ...group, keys: [] }));
  for (const key of COPY_KEYS) {
    if (q) {
      const haystack = `${key} ${defaultText(key)} ${overrides[key] ?? ""}`.toLowerCase();
      if (!haystack.includes(q)) continue;
    }
    groups.find((group) => group.id === groupOf(key))?.keys.push(key);
  }
  return groups.filter((group) => group.keys.length > 0);
}
