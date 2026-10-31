/**
 * Distance between two people (DISC-01, D2). Each profile can carry latitude and longitude,
 * filled from its city name using the built-in UK place table (`uk-places.json`). Where either
 * person has no coordinates, distance falls back to the profile's old `distance_km` number
 * (kilometres from the demo centre), so nothing breaks for an unknown city.
 */
import data from "./uk-places.json" with { type: "json" };

type Query = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;
export type Coordinates = { latitude: number; longitude: number };

const PLACES = data.places as unknown as Record<string, [number, number]>;
const COUNTRY_WORDS = new Set(["uk", "united kingdom", "great britain", "gb", "england", "scotland", "wales", "northern ireland"]);

/** Lower case, no accents or punctuation, single spaces. "Southend-on-Sea" becomes "southend on sea". */
export function normalizePlace(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Coordinates for a free-text city, or null if it isn't in the table. Tries the whole text,
 * then each comma-separated part ("Hackney, London, UK" finds Hackney).
 */
export function lookupPlace(city: unknown): Coordinates | null {
  const text = String(city ?? "");
  const candidates = [normalizePlace(text), ...text.split(",").map(normalizePlace)];
  for (const key of candidates) {
    if (!key || COUNTRY_WORDS.has(key)) continue;
    const hit = PLACES[key];
    if (hit) return { latitude: hit[0], longitude: hit[1] };
  }
  return null;
}

/** Great-circle distance in kilometres. */
export function haversineKm(a: Coordinates, b: Coordinates): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}

/**
 * SQL for the distance in km from profile alias `from` to profile alias `to`: the great-circle
 * distance when both have coordinates, otherwise `fallback` (a SQL expression). Same maths as
 * haversineKm. The aliases and fallback are fixed strings in our own code, never user input.
 */
export function distanceSql(from: string, to: string, fallback: string): string {
  return `coalesce(case
    when ${from}.latitude is not null and ${from}.longitude is not null
     and ${to}.latitude is not null and ${to}.longitude is not null
    then 6371 * 2 * asin(sqrt(least(1,
      power(sin(radians(${to}.latitude - ${from}.latitude) / 2), 2)
      + cos(radians(${from}.latitude)) * cos(radians(${to}.latitude))
        * power(sin(radians(${to}.longitude - ${from}.longitude) / 2), 2))))
  end, ${fallback})`;
}

/** Distance from `me` to `p` (falls back to p's number) and from `p` to `me` (falls back to me's). */
export const DIST_ME_TO_P = distanceSql("me", "p", "p.distance_km");
export const DIST_P_TO_ME = distanceSql("p", "me", "me.distance_km");

/**
 * Gives every profile that has a city but no coordinates its coordinates, when the city is in
 * the table. Cheap and safe to repeat: it only touches rows that still have none. Unknown
 * cities are skipped and keep using `distance_km`.
 *
 * The four built-in `sample-*` profiles (migration 0002) are skipped on purpose: their cities
 * do not match their distance numbers (Sam is "Manchester" at 22 km), so they keep the old
 * `distance_km` and behave as before. The seeded `demo-*` profiles get coordinates from the seed.
 */
export async function ensureCoordinates(query: Query): Promise<number> {
  const cities = await query(
    `select distinct city from profiles
     where latitude is null and length(trim(city)) > 0 and user_id not like 'sample-%'
     limit 200`,
  );
  let filled = 0;
  for (const row of cities) {
    const place = lookupPlace(row.city);
    if (!place) continue;
    await query(
      `update profiles set latitude = $2, longitude = $3
       where city = $1 and latitude is null and user_id not like 'sample-%'`,
      [row.city, place.latitude, place.longitude],
    );
    filled += 1;
  }
  return filled;
}
