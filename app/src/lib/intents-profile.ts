const KIDS = ["", "wants kids", "has kids", "doesn't want kids", "not sure"];
const HABIT = ["", "no", "sometimes", "yes"];

export type Prompt = { question: string; answer: string };

export type ProfileDetails = {
  bio: string;
  heightCm: number | null;
  kids: string;
  smoking: string;
  drinking: string;
  prompts: Prompt[];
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
  return { ok: true, data: { bio, heightCm, kids, smoking, drinking, prompts: cleanPrompts } };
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
  return { ok: true, data: { ageMin, ageMax, maxDistanceKm, intent, intentDealbreaker } };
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
