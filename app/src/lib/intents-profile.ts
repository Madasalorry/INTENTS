const KIDS = ["", "wants kids", "has kids", "doesn't want kids", "not sure"];
const HABIT = ["", "no", "sometimes", "yes"];

export type Prompt = { question: string; answer: string };

// Demo Stage C1 (migration 0017). "" = gender not set.
export const GENDERS = ["man", "woman", "non_binary", "prefer_not"] as const;
export const SHOW_ME = ["everyone", "men", "women", "non_binary"] as const;
const SHOW_ME_GENDER: Record<string, string> = { men: "man", women: "woman", non_binary: "non_binary" };
const INTERESTS_MAX = 8;
const INTEREST_CHARS = 30;

/** Does `gender` fit a "show me" choice? Unset and prefer_not fit only "everyone". */
export function showMeMatches(showMe: string, gender: string | null | undefined) {
  if (showMe === "everyone") return true;
  return Boolean(gender) && SHOW_ME_GENDER[showMe] === gender;
}

/** Both ways, like age: each person must fit the other's "show me". */
export function genderCompatible(
  viewerShowMe: string,
  viewerGender: string | null | undefined,
  otherShowMe: string,
  otherGender: string | null | undefined,
) {
  return showMeMatches(viewerShowMe, otherGender) && showMeMatches(otherShowMe, viewerGender);
}

/** Trimmed, de-duplicated (case-insensitive), at most 8 items of 30 characters. */
export function cleanInterests(input: unknown): { ok: true; data: string[] } | { ok: false; error: string } {
  if (input == null) return { ok: true, data: [] };
  if (!Array.isArray(input)) return { ok: false, error: "interests" };
  const seen = new Set<string>();
  const data: string[] = [];
  for (const raw of input) {
    const item = String(raw ?? "").trim().replace(/\s+/g, " ");
    if (!item) continue;
    if (item.length > INTEREST_CHARS) return { ok: false, error: "interests" };
    if (seen.has(item.toLowerCase())) continue;
    seen.add(item.toLowerCase());
    data.push(item);
  }
  if (data.length > INTERESTS_MAX) return { ok: false, error: "interests" };
  return { ok: true, data };
}

export type ProfileDetails = {
  bio: string;
  heightCm: number | null;
  kids: string;
  smoking: string;
  drinking: string;
  prompts: Prompt[];
  gender: string;
  interests: string[];
};

export function cleanDetails(input: Partial<ProfileDetails>): { ok: true; data: ProfileDetails } | { ok: false; error: string } {
  const bio = String(input.bio ?? "").trim();
  if (bio.length > 280) return { ok: false, error: "bio" };
  const heightRaw = input.heightCm;
  const heightCm = heightRaw == null || heightRaw === ("" as unknown) ? null : Number(heightRaw);
  if (heightCm != null && (!Number.isInteger(heightCm) || heightCm < 120 || heightCm > 230)) {
    return { ok: false, error: "height" };
  }
  const kids = String(input.kids ?? "");
  const smoking = String(input.smoking ?? "");
  const drinking = String(input.drinking ?? "");
  if (!KIDS.includes(kids) || !HABIT.includes(smoking) || !HABIT.includes(drinking)) {
    return { ok: false, error: "facts" };
  }
  const prompts = Array.isArray(input.prompts) ? input.prompts : [];
  if (prompts.length > 3) return { ok: false, error: "prompts" };
  const cleanPrompts = prompts.map((row) => ({
    question: String(row?.question ?? "").trim().slice(0, 80),
    answer: String(row?.answer ?? "").trim().slice(0, 140),
  }));
  if (cleanPrompts.some((row) => !row.question || !row.answer)) return { ok: false, error: "prompts" };
  const gender = String(input.gender ?? "");
  if (gender && !(GENDERS as readonly string[]).includes(gender)) return { ok: false, error: "gender" };
  const interests = cleanInterests(input.interests);
  if (!interests.ok) return interests;
  return { ok: true, data: { bio, heightCm, kids, smoking, drinking, prompts: cleanPrompts, gender, interests: interests.data } };
}

export const INTENT_LABELS: Record<string, string> = {
  relationship: "Serious Relationship",
  dating: "Dating",
  drinks: "Grab a drink",
  not_sure: "Working it out",
  explore: "Exploring",
  nsa: "Short-term or FWB",
};

export const INTENTS = Object.keys(INTENT_LABELS);

export function intentLabel(value: string) {
  return INTENT_LABELS[value] ?? value;
}

const SPECTRUM = ["relationship", "dating", "drinks", "explore", "nsa"];

export function intentDistance(a: string, b: string) {
  const left = SPECTRUM.indexOf(a);
  const right = SPECTRUM.indexOf(b);
  if (left < 0 || right < 0) return null;
  return Math.abs(left - right);
}

export function intentOverlap(a: string, b: string) {
  if (a === b) return 20;
  if (a === "not_sure" || b === "not_sure") return 10;
  const distance = intentDistance(a, b);
  if (distance === 1) return 14;
  if (distance === 2) return 7;
  return 0;
}

export function inIntentWindow(deal: string, intent: string) {
  if (deal === "not_sure" || intent === "not_sure") return true;
  if (deal === intent) return true;
  return intentDistance(deal, intent) === 1;
}

export function intentCompatible(
  viewerIntent: string,
  viewerDeal: string | null,
  otherIntent: string,
  otherDeal: string | null,
) {
  if (viewerDeal && !inIntentWindow(viewerDeal, otherIntent)) return false;
  if (otherDeal && !inIntentWindow(otherDeal, viewerIntent)) return false;
  return true;
}

export type Preferences = {
  ageMin: number;
  ageMax: number;
  maxDistanceKm: number;
  intent: string;
  intentDealbreaker: string | null;
  showMe: string;
};

export function cleanPreferences(input: Partial<Preferences>): { ok: true; data: Preferences } | { ok: false; error: string } {
  const ageMin = Number(input.ageMin);
  const ageMax = Number(input.ageMax);
  const maxDistanceKm = Number(input.maxDistanceKm);
  const intent = String(input.intent ?? "");
  const rawDeal = input.intentDealbreaker;
  const intentDealbreaker = rawDeal == null || rawDeal === "" ? null : String(rawDeal);
  if (!Number.isInteger(ageMin) || !Number.isInteger(ageMax) || ageMin < 18 || ageMax > 99 || ageMin > ageMax) {
    return { ok: false, error: "age" };
  }
  if (!Number.isInteger(maxDistanceKm) || maxDistanceKm < 1 || maxDistanceKm > 500) {
    return { ok: false, error: "distance" };
  }
  if (!INTENTS.includes(intent)) return { ok: false, error: "intent" };
  if (intentDealbreaker && !INTENTS.includes(intentDealbreaker)) return { ok: false, error: "dealbreaker" };
  const showMe = String(input.showMe ?? "everyone");
  if (!(SHOW_ME as readonly string[]).includes(showMe)) return { ok: false, error: "show_me" };
  return { ok: true, data: { ageMin, ageMax, maxDistanceKm, intent, intentDealbreaker, showMe } };
}

const PHOTO_PREFIX = "data:image/";
// /uploads/ = static files in public/ (sample.svg); /photos/ = stored in Postgres (migration 0014).
const STORED_PHOTO = /^\/uploads\/[a-z0-9-]+\.(jpg|png|webp|svg)$|^\/photos\/[0-9a-f-]{36}\.(jpg|png|webp)$/;
const PHOTO_MAX = 6;
const PHOTO_CHARS = 180000;

export function cleanPhotos(input: unknown): { ok: true; data: string[] } | { ok: false; error: string } {
  if (!Array.isArray(input)) return { ok: false, error: "photos" };
  if (input.length > PHOTO_MAX) return { ok: false, error: "photos" };
  const photos = input.map((item) => String(item ?? ""));
  const valid = photos.every(
    (item) => STORED_PHOTO.test(item) || (item.startsWith(PHOTO_PREFIX) && item.length <= PHOTO_CHARS),
  );
  if (!valid) return { ok: false, error: "photos" };
  return { ok: true, data: photos };
}
