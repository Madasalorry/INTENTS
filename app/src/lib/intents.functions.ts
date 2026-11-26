import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import { blockPair, fileReport, hideReported } from "@/lib/intents-safety";
import {
  isSyntheticInterestId,
  listPosition,
  MAX_LIST_POSITION,
  track,
  trackOnce,
} from "@/lib/intents-events";
import { changedCriteria, filteredOutCounts, listKey } from "@/lib/intents-analytics";
import { refundNote } from "@/lib/intents-notices";
import { ownsPhotos, pruneRemovedPhotos, storePhoto } from "@/lib/intents-photos";
import {
  cleanDetails,
  cleanPhotos,
  cleanPreferences,
  GENDERS,
  INTENTS,
  type Preferences,
  type ProfileDetails,
  type Prompt,
} from "@/lib/intents-profile";
import {
  compatibility,
  compatibilityParts,
  inboxKey,
  newestFirst,
  ringParts,
} from "@/lib/intents-score";
import { genderCompatible, intentCompatible } from "@/lib/intents-profile";
import { acceptNotice, noticeAccepted, NOTICE_VERSION } from "@/lib/intents-notice";
import { acceptInterest, reciprocateInterest } from "@/lib/intents-reciprocate";
import { unmatchPair } from "@/lib/intents-unmatch";
import { autopilotEnabled, runAutopilot } from "@/lib/intents-autopilot";
import {
  contextRows,
  discoverRows,
  dismissedRows,
  inboxRows,
  touchLastActive,
} from "@/lib/intents-discover";
import { exposureContext, listItems } from "@/lib/intents-context";
import type { Sql } from "@/lib/db";
import {
  DIST_ME_TO_P as DIST_ME_TO_P_SQL,
  DIST_P_TO_ME as DIST_P_TO_ME_SQL,
  distanceSql,
  ensureCoordinates,
  lookupPlace,
} from "@/lib/intents-geo";
import { loadAllocations } from "@/lib/intents-allocations";
import { matchItem, type MatchRow } from "@/lib/intents-match-view";
import { badgeWord, setCopyMode, viewerCopyMode, visibleCasualStyle } from "@/lib/intents-mode";
import {
  allocateInterest,
  dayKey,
  expireDue,
  isLevel,
  rollDay,
  type InterestLevel,
} from "@/lib/intents-allocate";

// Profile ids are better-auth / gate ids or seeded `sample-*` ids, not UUIDs.
// Bound the shape (printable, no spaces, ≤128); the profile lookup decides the rest.
const profileId = z.string().regex(/^[\x21-\x7e]{1,128}$/);

// Demo mode (DEMO_MODE=true): new users start at the demo centre (F-13) and the
// app shows the DEV MODE banner.
const demoMode = () => process.env.DEMO_MODE?.trim() === "true";

// Demo Stage D: the session id for analytics de-duplication (never the token).
// Imported lazily so server-only auth code stays out of the browser bundle.
async function sessionId(): Promise<string> {
  const { currentSessionId } = await import("@/lib/auth/verify.server");
  return (await currentSessionId().catch(() => null)) ?? "none";
}

// Owner "act as" (god-mode): the owner's real id when this request is impersonating, else null.
// Folded into events so simulated activity carries `impersonated_by` and can be set apart from real
// tester data in the beta figures. Null (nothing added) on every normal request.
async function impersonatedById(): Promise<string | null> {
  try {
    const { currentImpersonatedBy } = await import("@/lib/auth/verify.server");
    return currentImpersonatedBy();
  } catch {
    return null;
  }
}

// Autonomous demo profiles (docs/demo/AUTOPILOT.md) act on a tester's own requests. Best effort: it
// never slows or breaks the page (errors are logged), and the same person is not ticked again
// within 20 seconds on this server. A repeat is harmless anyway: decisions are deterministic.
const lastAutopilotTick = new Map<string, number>();
async function autopilotTick(sql: Sql, userId: string) {
  if (!autopilotEnabled(process.env)) return;
  const now = Date.now();
  if (now - (lastAutopilotTick.get(userId) ?? 0) < 20_000) return;
  lastAutopilotTick.set(userId, now);
  try {
    await runAutopilot(sql, { testerId: userId });
  } catch (error) {
    console.error("[autopilot] tick failed:", error instanceof Error ? error.message : error);
  }
}

type EventQuery = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

// Server-side events are best effort (an analytics failure must never undo or block what the person
// did) and carry the caller's session. Events that must agree with a token change are recorded
// inside that transaction by allocateInterest / expireDue / rollDay instead.
async function emit(query: EventQuery, name: string, props: Record<string, unknown>) {
  const sid = await sessionId();
  const imp = await impersonatedById();
  return track(query, name, {
    ...(sid !== "none" ? { session_id: sid } : {}),
    ...(imp ? { impersonated_by: imp } : {}),
    ...props,
  });
}
async function emitOnce(
  query: EventQuery,
  name: string,
  key: string,
  props: Record<string, unknown>,
) {
  const sid = await sessionId();
  const imp = await impersonatedById();
  return trackOnce(query, name, key, {
    ...(sid !== "none" ? { session_id: sid } : {}),
    ...(imp ? { impersonated_by: imp } : {}),
    ...props,
  });
}

// Measurement context for one candidate (bands only, docs/demo/MEASUREMENT_SPEC.md). Failing to
// build it must never stop the action, so it returns nothing instead.
async function contextFor(sql: Sql, viewerId: string, candidateId: string) {
  try {
    const row = (await contextRows(sql, viewerId, [candidateId]))[0];
    return row ? exposureContext(row) : {};
  } catch (error) {
    console.error(
      "[events] could not build context:",
      error instanceof Error ? error.message : error,
    );
    return {};
  }
}

type ProfileInput = {
  displayName: string;
  age: number;
  city: string;
  intent: string;
  ageMin: number;
  ageMax: number;
  maxDistanceKm: number;
  gender: string;
};

function asProfile(input: unknown): ProfileInput {
  const row = (input ?? {}) as Partial<ProfileInput>;
  return {
    displayName: String(row.displayName ?? "").trim(),
    age: Number(row.age),
    city: String(row.city ?? "").trim(),
    intent: String(row.intent ?? ""),
    ageMin: Number(row.ageMin),
    ageMax: Number(row.ageMax),
    maxDistanceKm: Number(row.maxDistanceKm),
    gender: String(row.gender ?? ""),
  };
}

async function ensureAccount(userId: string) {
  const sql = await getSql();
  // day_key is UTC (see dayKey). Never server-local time — the daily reset keys off it.
  const today = dayKey();
  await sql`
    insert into token_accounts (user_id, balance, daily_spend, day_key)
    values (${userId}, 10, 0, ${today})
    on conflict (user_id) do nothing
  `;
}

export const getMe = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const profiles = await sql<{
      display_name: string;
      age: number;
      city: string;
      intent: string;
      bio: string;
      height_cm: number | null;
      kids: string;
      smoking: string;
      drinking: string;
      prompts: Prompt[];
      age_min: number;
      age_max: number;
      max_distance_km: number;
      intent_dealbreaker: string | null;
      photos: string[];
      copy_mode: string;
      casual_style: string | null;
      gender: string | null;
      show_me: string;
      interests: string[];
    }>`
      select display_name, age, city, intent, bio, height_cm, kids, smoking, drinking, prompts,
             age_min, age_max, max_distance_km, intent_dealbreaker, photos, copy_mode, casual_style,
             gender, show_me, interests
      from profiles where user_id = ${context.userId}
    `;
    const sid = await sessionId();
    await emitOnce(sql.query.bind(sql), "session_start", `session_start:${sid}`, {
      user_id: context.userId,
      session_id: sid,
    });
    // Owner decision 2026-11-13: in DEMO_MODE the privacy notice is skipped for everyone (all users are
    // allowlisted, DEMO_ALLOWED_EMAIL). No consent is recorded then — this intentionally overrides
    // RETENTION-01's recorded agreement for the closed beta. A public build must NOT run with DEMO_MODE
    // set, or must re-enable the notice (see FINAL-LEGAL-01 / REVIEW-PUBLIC-01).
    const accepted = demoMode() || (await noticeAccepted(sql.query.bind(sql), context.userId));
    if (!profiles[0])
      return { profile: null, balance: 10, demoMode: demoMode(), noticeAccepted: accepted };
    // Last time the person used the app (DISC-01, D3), written at most once an hour.
    await touchLastActive(sql, context.userId);
    await ensureAccount(context.userId);
    await expireDue(sql);
    // Apply the UTC daily reset now, so the balance shown is the balance that can be spent.
    await rollDay(sql.query.bind(sql), context.userId);
    await autopilotTick(sql, context.userId);
    const accounts = await sql<{ balance: number }>`
      select balance from token_accounts where user_id = ${context.userId}
    `;
    const row = profiles[0];
    return {
      profile: {
        ...row,
        prompts: Array.isArray(row.prompts) ? row.prompts : [],
        photos: Array.isArray(row.photos) ? row.photos : [],
        interests: Array.isArray(row.interests) ? row.interests : [],
      },
      balance: Number(accounts[0]?.balance ?? 10),
      demoMode: demoMode(),
      noticeAccepted: accepted,
    };
  });

// The privacy notice (docs/demo/RETENTION.md). The acceptance is recorded per version, once.
export const acceptPrivacyNotice = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const first = await acceptNotice(sql.query.bind(sql), context.userId);
    if (first)
      await emit(sql.query.bind(sql), "notice_accepted", {
        user_id: context.userId,
        version: NOTICE_VERSION,
      });
    return { ok: true as const };
  });

export const saveProfile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(asProfile)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const refuse = async (
      error: "incomplete" | "age" | "intent" | "preferences" | "gender" | "notice",
    ) => {
      await emit(sql.query.bind(sql), "onboarding_failed", { user_id: context.userId, error });
      return { ok: false as const, error };
    };
    // No profile (the first personal data stored) without the recorded agreement to the current notice.
    if (!demoMode() && !(await noticeAccepted(sql.query.bind(sql), context.userId)))
      return refuse("notice");
    if (!data.displayName || !data.city) return refuse("incomplete");
    if (!Number.isFinite(data.age) || data.age < 18) return refuse("age");
    if (!INTENTS.includes(data.intent)) return refuse("intent");
    if (data.ageMin > data.ageMax || data.maxDistanceKm <= 0) return refuse("preferences");
    if (data.gender && !(GENDERS as readonly string[]).includes(data.gender))
      return refuse("gender");

    const existing = await sql<{
      user_id: string;
    }>`select user_id from profiles where user_id = ${context.userId}`;
    // City-level coordinates from the built-in UK place table. An unknown city leaves them empty
    // and distance falls back to distance_km.
    const place = lookupPlace(data.city);
    await sql`
      insert into profiles (
        user_id, display_name, age, city, intent, age_min, age_max, max_distance_km, is_sample, gender,
        distance_km, latitude, longitude
      ) values (
        ${context.userId}, ${data.displayName}, ${data.age}, ${data.city}, ${data.intent},
        ${data.ageMin}, ${data.ageMax}, ${data.maxDistanceKm}, false, ${data.gender || null},
        ${demoMode() ? 0 : 12}, ${place?.latitude ?? null}, ${place?.longitude ?? null}
      )
      on conflict (user_id) do update set
        display_name = excluded.display_name,
        age = excluded.age,
        city = excluded.city,
        latitude = excluded.latitude,
        longitude = excluded.longitude,
        intent = excluded.intent,
        copy_mode = case when excluded.intent = 'nsa' then profiles.copy_mode else 'standard' end,
        casual_style = case when excluded.intent = 'nsa' then profiles.casual_style else null end,
        age_min = excluded.age_min,
        age_max = excluded.age_max,
        max_distance_km = excluded.max_distance_km,
        gender = coalesce(excluded.gender, profiles.gender),
        updated_at = now()
    `;
    await ensureAccount(context.userId);
    if (existing.length === 0) {
      await emit(sql.query.bind(sql), "onboarding_completed", { user_id: context.userId });
    }

    const incoming = await sql<{ id: string }>`
      select id from interests where recipient_id = ${context.userId} limit 1
    `;
    if (incoming.length === 0) {
      await sql`
        insert into interests (id, sender_id, recipient_id, level, cost, status, expires_at)
        values (
          ${`seed-${context.userId}`},
          'sample-sam',
          ${context.userId},
          'strong',
          5,
          'pending',
          now() + interval '7 days'
        )
        on conflict (id) do nothing
      `;
    }
    return { ok: true as const };
  });

export const saveDetails = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: Partial<ProfileDetails>) => input)
  .handler(async ({ context, data }) => {
    const clean = cleanDetails(data);
    if (!clean.ok) return clean;
    const sql = await getSql();
    const rows = await sql<{ user_id: string }>`
      update profiles set
        bio = ${clean.data.bio},
        height_cm = ${clean.data.heightCm},
        kids = ${clean.data.kids},
        smoking = ${clean.data.smoking},
        drinking = ${clean.data.drinking},
        prompts = ${JSON.stringify(clean.data.prompts)}::jsonb,
        gender = ${clean.data.gender || null},
        interests = ${JSON.stringify(clean.data.interests)}::jsonb,
        updated_at = now()
      where user_id = ${context.userId}
      returning user_id
    `;
    if (!rows[0]) return { ok: false as const, error: "incomplete" };
    return { ok: true as const };
  });

export const savePreferences = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: Partial<Preferences>) => input)
  .handler(async ({ context, data }) => {
    const clean = cleanPreferences(data);
    if (!clean.ok) return clean;
    const sql = await getSql();
    const before = await sql<Record<string, unknown>>`
      select age_min as "ageMin", age_max as "ageMax", max_distance_km as "maxDistanceKm", intent,
             intent_dealbreaker as "intentDealbreaker", show_me as "showMe"
      from profiles where user_id = ${context.userId}
    `;
    const rows = await sql<{ user_id: string }>`
      update profiles set
        age_min = ${clean.data.ageMin},
        age_max = ${clean.data.ageMax},
        max_distance_km = ${clean.data.maxDistanceKm},
        intent = ${clean.data.intent},
        copy_mode = case when ${clean.data.intent}::text = 'nsa' then copy_mode else 'standard' end,
        casual_style = case when ${clean.data.intent}::text = 'nsa' then casual_style else null end,
        intent_dealbreaker = ${clean.data.intentDealbreaker},
        show_me = ${clean.data.showMe},
        updated_at = now()
      where user_id = ${context.userId}
      returning user_id
    `;
    if (!rows[0]) return { ok: false as const, error: "incomplete" };
    const fields = changedCriteria(before[0] ?? {}, { ...clean.data });
    if (fields.length > 0) {
      // Values are numbers and fixed choices (age range, distance, intent, deal-breaker, show-me),
      // so old and new are recorded as well as the field names.
      const changes = Object.fromEntries(
        fields.map((field) => [
          field,
          [before[0]?.[field] ?? null, (clean.data as Record<string, unknown>)[field] ?? null],
        ]),
      );
      await emit(sql.query.bind(sql), "search_criteria_changed", {
        user_id: context.userId,
        fields,
        changes,
      });
    }
    return { ok: true as const };
  });

export const savePhotos = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { photos: unknown }) => input)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const query = sql.query.bind(sql);
    const clean = cleanPhotos(data.photos);
    if (!clean.ok) {
      await emit(query, "profile_photos_failed", {
        user_id: context.userId,
        error: String((clean as { error?: unknown }).error ?? "photos"),
      });
      return clean;
    }
    // photo_files.owner_id references profiles, and a kept /photos/ path must be the caller's own.
    const profile = await sql<{
      user_id: string;
    }>`select user_id from profiles where user_id = ${context.userId}`;
    if (!profile[0]) return { ok: false as const, error: "incomplete" };
    if (!(await ownsPhotos(query, context.userId, clean.data))) {
      await emit(query, "profile_photos_failed", { user_id: context.userId, error: "photos" });
      return { ok: false as const, error: "photos" };
    }
    const stored: string[] = [];
    for (const photo of clean.data) {
      stored.push(
        photo.startsWith("data:") ? await storePhoto(query, context.userId, photo) : photo,
      );
    }
    const rows = await sql<{ user_id: string }>`
      update profiles set
        photos = ${JSON.stringify(stored)}::jsonb,
        photo = ${stored.length > 0 ? "has" : "mark"},
        updated_at = now()
      where user_id = ${context.userId}
      returning user_id
    `;
    if (!rows[0]) return { ok: false as const, error: "incomplete" };
    await pruneRemovedPhotos(query, context.userId, stored);
    await emit(query, "profile_photos_saved", { user_id: context.userId, count: stored.length });
    return { ok: true as const, photos: stored };
  });

export const getPerson = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((input: string | { userId: string; position?: number; list?: string }) =>
    typeof input === "string" ? { userId: input } : input,
  )
  .handler(async ({ context, data }) => {
    const userId = data.userId;
    if (!profileId.safeParse(userId).success || userId === context.userId) {
      return { ok: false as const, error: "hidden" };
    }
    const sql = await getSql();
    const hidden = await sql<{ id: string }>`
      select blocker_id as id from blocks
      where (blocker_id = ${context.userId} and blocked_id = ${userId})
         or (blocker_id = ${userId} and blocked_id = ${context.userId})
      union all
      select id from matches
      where active = false
        and ((user_a_id = ${context.userId} and user_b_id = ${userId})
          or (user_a_id = ${userId} and user_b_id = ${context.userId}))
      union all
      select reporter_id as id from reports
      where reporter_id = ${context.userId} and reported_id = ${userId}
    `;
    if (hidden.length > 0) return { ok: false as const, error: "hidden" };
    const rows = await sql.query<{
      user_id: string;
      display_name: string;
      age: number;
      city: string;
      distance_km: number;
      intent: string;
      bio: string;
      height_cm: number | null;
      kids: string;
      smoking: string;
      drinking: string;
      prompts: Prompt[];
      photos: string[];
      interests: string[];
      active_at: string;
      viewer_intent: string | null;
      viewer_age_min: number | null;
      viewer_age_max: number | null;
      viewer_max_distance_km: number | null;
    }>(
      `select p.user_id, p.display_name, p.age, p.city, ${distanceSql("me", "p", "p.distance_km")} as distance_km,
              p.intent, p.bio, p.height_cm, p.kids, p.smoking, p.drinking, p.prompts, p.photos, p.interests,
              coalesce(p.last_active_at, p.updated_at) as active_at,
              me.intent as viewer_intent, me.age_min as viewer_age_min, me.age_max as viewer_age_max,
              me.max_distance_km as viewer_max_distance_km
       from profiles p
       left join profiles me on me.user_id = $1
       where p.user_id = $2`,
      [context.userId, userId],
    );
    const person = rows[0];
    const viewerMode = await viewerCopyMode(sql.query.bind(sql), context.userId);
    const theirMode = await sql<{ copy_mode: string; casual_style: string | null }>`
      select copy_mode, casual_style from profiles where user_id = ${userId}
    `;
    if (!person) return { ok: false as const, error: "hidden" };
    // The same live-ring shares as Discover (docs/15 A8 revision), never a number. Null when the
    // viewer has no profile (dev-user mode, or an incomplete account) rather than guess at it.
    const ring =
      person.viewer_age_min == null ||
      person.viewer_age_max == null ||
      person.viewer_max_distance_km == null ||
      person.viewer_intent == null
        ? null
        : ringParts(
            compatibilityParts(
              {
                age: 0,
                distanceKm: 0,
                intent: person.viewer_intent,
                activeAt: new Date(),
                ageMin: person.viewer_age_min,
                ageMax: person.viewer_age_max,
                maxDistanceKm: person.viewer_max_distance_km,
              },
              {
                age: Number(person.age),
                distanceKm: Number(person.distance_km),
                intent: person.intent,
                activeAt: person.active_at,
                ageMin: 0,
                ageMax: 0,
                maxDistanceKm: 0,
              },
            ),
          );
    const sid = await sessionId();
    await emitOnce(
      sql.query.bind(sql),
      "profile_viewed",
      `profile_viewed:${sid}:${context.userId}:${userId}`,
      {
        user_id: context.userId,
        profile_id: userId,
        session_id: sid,
        ...listPosition(data),
      },
    );
    const incoming = await sql<{ level: InterestLevel }>`
      select level from interests
      where sender_id = ${userId} and recipient_id = ${context.userId} and status = 'pending'
      limit 1
    `;
    const outgoing = await sql<{ id: string }>`
      select id from interests
      where sender_id = ${context.userId} and recipient_id = ${userId} and status = 'pending'
      limit 1
    `;
    const matched = await sql<{ id: string }>`
      select id from matches
      where active
        and ((user_a_id = ${context.userId} and user_b_id = ${userId})
          or (user_a_id = ${userId} and user_b_id = ${context.userId}))
      limit 1
    `;
    return {
      ok: true as const,
      person: {
        user_id: person.user_id,
        display_name: person.display_name,
        city: person.city,
        intent: person.intent,
        bio: person.bio,
        kids: person.kids,
        smoking: person.smoking,
        drinking: person.drinking,
        age: Number(person.age),
        distance_km: Math.round(Number(person.distance_km)),
        height_cm: person.height_cm == null ? null : Number(person.height_cm),
        prompts: Array.isArray(person.prompts) ? person.prompts : [],
        photos: Array.isArray(person.photos) ? person.photos : [],
        interests: Array.isArray(person.interests) ? person.interests : [],
        // The live ring's shares, same as Discover (docs/15 A8 revision); never a number.
        ring,
      },
      badge: incoming[0] ? badgeWord(incoming[0].level, viewerMode) : null,
      casual_style: visibleCasualStyle(
        viewerMode,
        theirMode[0]?.copy_mode,
        theirMode[0]?.casual_style,
      ),
      interest_sent: outgoing.length > 0,
      match_id: matched[0]?.id ?? null,
    };
  });

// Casual mode opt-in (migration 0015). Only "Short-term or FWB" users may switch to casual.
export const setMode = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { mode: string; style?: string | null }) => input)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    return setCopyMode(sql.query.bind(sql), context.userId, data.mode, data.style ?? null);
  });

export const passPerson = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { userId: string; position?: number; list?: string }) => input)
  .handler(async ({ context, data }) => {
    if (!profileId.safeParse(data.userId).success || data.userId === context.userId) {
      return { ok: false as const, error: "hidden" };
    }
    const sql = await getSql();
    // passes.passed_id references profiles: an unknown id is "hidden", not a 500.
    const person = await sql<{ user_id: string }>`
      select user_id from profiles where user_id = ${data.userId}
    `;
    if (!person[0]) return { ok: false as const, error: "hidden" };
    await sql`
      insert into passes (user_id, passed_id) values (${context.userId}, ${data.userId})
      on conflict do nothing
    `;
    await emit(sql.query.bind(sql), "profile_passed", {
      user_id: context.userId,
      profile_id: data.userId,
      ...listPosition(data),
      ...(await contextFor(sql, context.userId, data.userId)),
    });
    return { ok: true as const, refunded: false };
  });

export const listRefundNotes = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    await expireDue(sql);
    const rows = await sql<{
      id: string;
      props: { profile_id?: string; amount_refunded?: number };
    }>`
      select e.id, e.props
      from events e
      where e.user_id = ${context.userId}
        and e.name = 'tokens_refunded'
        and not exists (
          select 1 from seen_notices s where s.user_id = e.user_id and s.event_id = e.id
        )
      order by e.created_at
    `;
    const notes = [];
    for (const row of rows) {
      const profileId = String(row.props?.profile_id ?? "");
      const amount = Number(row.props?.amount_refunded ?? 0);
      const names = profileId
        ? await sql<{
            display_name: string;
          }>`select display_name from profiles where user_id = ${profileId}`
        : [];
      notes.push({ id: row.id, text: refundNote(names[0]?.display_name ?? "", amount) });
    }
    return { notes };
  });

export const dismissRefundNote = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { id: string }) => input)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const owned = await sql<{ id: string }>`
      select id from events where id = ${data.id} and user_id = ${context.userId} and name = 'tokens_refunded'
    `;
    if (!owned[0]) return { ok: false as const };
    await sql`
      insert into seen_notices (user_id, event_id) values (${context.userId}, ${data.id})
      on conflict do nothing
    `;
    return { ok: true as const };
  });

export const listDiscover = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    await expireDue(sql);
    const mine = await sql<{
      photos: unknown;
    }>`select photos from profiles where user_id = ${context.userId}`;
    const minePhotos = Array.isArray(mine[0]?.photos) ? mine[0].photos : [];
    if (minePhotos.length === 0) {
      const sid = await sessionId();
      await emitOnce(
        sql.query.bind(sql),
        "discover_empty",
        `discover_empty:${sid}:${context.userId}:photo`,
        {
          user_id: context.userId,
          reason: "no_photo",
        },
      );
      return { items: [], incomplete: "photo" as const };
    }
    await ensureCoordinates(sql.query.bind(sql));
    const rows = await discoverRows(sql, context.userId);
    const sorted = rows
      .filter((row) =>
        intentCompatible(row.viewer_intent, row.viewer_deal, row.intent, row.other_deal),
      )
      // Both ways, like age (migration 0017; owner-approved, Discover only — not the Inbox).
      .filter((row) =>
        genderCompatible(
          row.viewer_show_me,
          row.viewer_gender,
          row.other_show_me,
          row.other_gender,
        ),
      )
      .map((row) => {
        const parts = compatibilityParts(
          {
            age: 0,
            distanceKm: 0,
            intent: row.viewer_intent,
            activeAt: row.active_at,
            ageMin: Number(row.age_min),
            ageMax: Number(row.age_max),
            maxDistanceKm: Number(row.max_distance_km),
          },
          {
            age: Number(row.age),
            distanceKm: Number(row.dist_km),
            intent: row.intent,
            activeAt: row.active_at,
            ageMin: 0,
            ageMax: 0,
            maxDistanceKm: 0,
          },
        );
        return {
          user_id: row.user_id,
          display_name: row.display_name,
          age: Number(row.age),
          city: row.city,
          distance_km: Math.round(Number(row.dist_km)),
          photo: typeof row.photo === "string" ? row.photo : null,
          // The live ring (docs/15 A8 revision 2026-11-10): shares in tenths, never displayed as numbers.
          ring: ringParts(parts),
          sort: Math.min(
            100,
            Math.max(0, Math.round(parts.distance + parts.age + parts.intent + parts.activity)),
          ),
          updated_at: row.updated_at,
        };
      })
      .sort((a, b) => b.sort - a.sort || newestFirst(a.updated_at, b.updated_at));

    // Fetch the last 7 UTC days of sent-interest counts for each visible profile.
    // Used by RecentActivity on the Discover card. Applies to all profiles including
    // automated sample/sim profiles — the query is purely a count over the interests
    // table with no autopilot-specific filtering.
    const userIds = sorted.map((r) => r.user_id);
    const activityMap = new Map<string, number[]>();
    for (const uid of userIds) activityMap.set(uid, [0, 0, 0, 0, 0, 0, 0]);
    if (userIds.length > 0) {
      const actRows = await sql.query<{ sender_id: string; day_offset: number; cnt: number }>(
        `select sender_id,
                (current_date at time zone 'UTC') - date_trunc('day', created_at at time zone 'UTC') as day_offset,
                count(*)::int as cnt
         from interests
         where sender_id = any($1)
           and created_at >= (current_date at time zone 'UTC') - interval '6 days'
         group by sender_id, day_offset`,
        [userIds],
      );
      for (const r of actRows) {
        const arr = activityMap.get(r.sender_id);
        if (!arr) continue;
        const idx = 6 - Number(r.day_offset); // oldest = index 0, today = index 6
        if (idx >= 0 && idx < 7) arr[idx] = Math.min(10, Number(r.cnt));
      }
    }

    const stripped = sorted
      .map(({ sort: _sort, updated_at: _updated, ...item }) => item);
    const items = stripped.map((item) => ({
      ...item,
      activities: activityMap.get(item.user_id) ?? [0, 0, 0, 0, 0, 0, 0],
    }));
    await noteDiscoverShown(
      sql,
      context.userId,
      items.map((item) => item.user_id),
    );
    return { items, incomplete: null };
  });

// Demo Stage D: profiles_displayed (the list, in order, with each profile's banded context) and
// profiles_filtered_out (counts by reason), once per session for the same list. A separate
// read-only count; the Discover query and order above are unchanged. An empty list also records
// discover_empty. The context is bands and categories only (intents-context.ts).
async function noteDiscoverShown(sql: Sql, userId: string, shown: string[]) {
  const query = sql.query.bind(sql);
  const sid = await sessionId();
  const key = `${sid}:${userId}:${listKey(shown)}`;
  let items: ReturnType<typeof listItems> = [];
  let viewerIntent: string | undefined;
  try {
    const rows = await contextRows(sql, userId, shown);
    const byId = new Map(rows.map((row) => [row.id, row]));
    items = listItems(shown.flatMap((id) => (byId.get(id) ? [byId.get(id)!] : [])));
    viewerIntent = rows[0]?.viewer_intent;
  } catch (error) {
    console.error(
      "[events] could not build the list context:",
      error instanceof Error ? error.message : error,
    );
  }
  const fresh = await emitOnce(query, "profiles_displayed", `profiles_displayed:${key}`, {
    user_id: userId,
    session_id: sid,
    count: shown.length,
    ...(viewerIntent ? { viewer_intent: viewerIntent } : {}),
    items,
  });
  if (!fresh) return;
  if (shown.length === 0) {
    await emitOnce(query, "discover_empty", `discover_empty:${sid}:${userId}:filtered`, {
      user_id: userId,
      reason: "filtered",
    });
  }
  const viewer = (
    await query(
      `select intent, intent_dealbreaker, show_me, gender from profiles where user_id = $1`,
      [userId],
    )
  )[0];
  const candidates = await query(
    `select p.user_id,
            jsonb_array_length(coalesce(p.photos, '[]'::jsonb)) >= 1 and length(trim(p.city)) > 0 as has_photo,
            (p.age between me.age_min and me.age_max and me.age between p.age_min and p.age_max) as age_ok,
            (${DIST_ME_TO_P_SQL} <= me.max_distance_km and ${DIST_P_TO_ME_SQL} <= p.max_distance_km) as distance_ok,
            p.intent, p.intent_dealbreaker as other_deal, p.show_me as other_show_me, p.gender as other_gender
     from profiles p join profiles me on me.user_id = $1
     where p.user_id <> me.user_id`,
    [userId],
  );
  const counts = filteredOutCounts(
    candidates as never,
    {
      intent: String(viewer?.intent ?? ""),
      deal: (viewer?.intent_dealbreaker as string | null) ?? null,
      showMe: String(viewer?.show_me ?? "everyone"),
      gender: (viewer?.gender as string | null) ?? null,
    },
    new Set(shown),
  );
  await emit(query, "profiles_filtered_out", { user_id: userId, session_id: sid, ...counts });
}

const interestSchema = z.object({
  recipientId: profileId,
  level: z.enum(["standard", "high", "strong"]),
  position: z.number().int().min(1).max(MAX_LIST_POSITION).optional(),
  list: z.enum(["discover", "inbox"]).optional(),
});

export const sendInterest = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => interestSchema.parse(input))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const sid = await sessionId();
    return allocateInterest(sql, context.userId, data.recipientId, data.level, new Date(), {
      ...listPosition(data),
      ...(sid !== "none" ? { sessionId: sid } : {}),
      ...(context.impersonatedBy ? { impersonatedBy: context.impersonatedBy } : {}),
      context: await contextFor(sql, context.userId, data.recipientId),
    });
  });

export const dismissInterest = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { interestId: string; position?: number; list?: string }) => input)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const rows = await sql<{ id: string; sender_id: string; level: string }>`
      update interests
      set status = 'dismissed', updated_at = now()
      where id = ${data.interestId}
        and recipient_id = ${context.userId}
        and status = 'pending'
      returning id, sender_id, level
    `;
    const row = rows[0];
    if (!row) return { ok: false as const, error: "interest_not_found" };
    await emit(sql.query.bind(sql), "interest_dismissed", {
      recipient_id: context.userId,
      interest_id: row.id,
      sender_id: row.sender_id,
      level: row.level,
      ...listPosition(data),
      ...(await contextFor(sql, context.userId, row.sender_id)),
    });
    return { ok: true as const, refunded: false };
  });

export const blockPerson = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { otherId: string; context?: string }) => ({
    ...input,
    otherId: profileId.parse(input.otherId),
  }))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const query = sql.query.bind(sql);
    const result = await blockPair(query, context.userId, data.otherId);
    if (!result.ok) return result;
    const place = data.context === "match" ? "match" : "interest";
    await emit(query, "block", {
      blocker_id: context.userId,
      blocked_id: data.otherId,
      context: place,
    });
    for (const row of result.closed) {
      if (String(row.recipient_id) === context.userId) {
        await emit(query, "interest_blocked", {
          recipient_id: context.userId,
          sender_id: row.sender_id,
          interest_id: row.id,
          level: row.level,
        });
      } else {
        // The blocker had sent this interest: it is closed with no other event.
        await emit(query, "interest_closed", {
          user_id: context.userId,
          interest_id: row.id,
          sender_id: row.sender_id,
          recipient_id: row.recipient_id,
          level: row.level,
          reason: "block",
        });
      }
    }
    // A block ends an open match without the unmatch action; record it as an unmatch with its reason.
    for (const match of result.ended) {
      await emit(query, "unmatch", {
        match_id: match.id,
        user_id: context.userId,
        initiated_by: context.userId,
        reason: "block",
      });
    }
    return { ok: true as const, blocked: true, notified: false, refunded: false };
  });

export const reportPerson = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (input: {
      otherId: string;
      reason: string;
      note?: string;
      interestId?: string;
      matchId?: string;
    }) => ({ ...input, otherId: profileId.parse(input.otherId) }),
  )
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const query = sql.query.bind(sql);
    let level: string | null = null;
    let messages: { sender_id: string; body: string }[] = [];
    if (data.interestId) {
      const rows = await sql<{ level: string; sender_id: string; recipient_id: string }>`
        select level, sender_id, recipient_id from interests where id = ${data.interestId}
      `;
      const row = rows[0];
      const pair =
        row &&
        ((row.sender_id === context.userId && row.recipient_id === data.otherId) ||
          (row.recipient_id === context.userId && row.sender_id === data.otherId));
      if (pair) level = row.level;
    }
    if (data.matchId) {
      const matches = await sql<{
        user_a_id: string;
        user_b_id: string;
        level_a: string;
        level_b: string;
      }>`
        select user_a_id, user_b_id, level_a, level_b from matches
        where id = ${data.matchId}
          and (user_a_id = ${context.userId} or user_b_id = ${context.userId})
      `;
      const match = matches[0];
      const otherIsInMatch =
        match && (match.user_a_id === data.otherId || match.user_b_id === data.otherId);
      if (match && otherIsInMatch) {
        level = level ?? (match.user_a_id === data.otherId ? match.level_a : match.level_b);
        const thread = await sql<{ sender_id: string; body: string }>`
          select sender_id, body from messages where match_id = ${data.matchId} order by created_at desc limit 8
        `;
        messages = thread.reverse();
      }
    }
    const result = await fileReport(
      query,
      context.userId,
      data.otherId,
      data.reason,
      data.note ?? "",
      {
        level,
        messages,
      },
    );
    if (!result.ok) return result;
    const hidden = await hideReported(query, context.userId, data.otherId);
    // The report dismisses their pending interest and ends any open match, with no other event.
    for (const row of hidden.dismissed) {
      await emit(query, "interest_closed", {
        user_id: context.userId,
        interest_id: row.id,
        sender_id: row.sender_id,
        recipient_id: row.recipient_id,
        level: row.level,
        reason: "report",
      });
    }
    for (const matchId of hidden.unmatched) {
      await emit(query, "unmatch", {
        match_id: matchId,
        user_id: context.userId,
        initiated_by: context.userId,
        reason: "report",
      });
    }
    await emit(query, "report", {
      reporter_id: context.userId,
      reported_id: data.otherId,
      reason: data.reason,
      context: data.matchId ? "match" : data.interestId ? "interest" : "other",
    });
    if (data.interestId && level) {
      await emit(query, "interest_reported", {
        recipient_id: context.userId,
        sender_id: data.otherId,
        interest_id: data.interestId,
        level,
        reason: data.reason,
      });
    }
    return result;
  });

export const listInbox = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    await expireDue(sql);
    await autopilotTick(sql, context.userId);
    const viewerMode = await viewerCopyMode(sql.query.bind(sql), context.userId);
    await ensureCoordinates(sql.query.bind(sql));
    const rows = (await inboxRows(sql, context.userId)) as (Awaited<
      ReturnType<typeof inboxRows>
    >[number] & { level: InterestLevel })[];
    const items = rows
      .filter((row) =>
        intentCompatible(row.viewer_intent, row.viewer_deal, row.intent, row.other_deal),
      )
      .map((row) => ({
        interest_id: row.interest_id,
        sender: {
          profile_id: row.sender_id,
          display_name: row.display_name,
          age: Number(row.age),
          city: row.city,
          photo: typeof row.photo === "string" ? row.photo : null,
        },
        badge: badgeWord(row.level, viewerMode),
        level: row.level,
        created_at: row.created_at,
        sort: inboxKey(
          compatibility(
            {
              age: 0,
              distanceKm: 0,
              intent: row.viewer_intent,
              activeAt: row.active_at,
              ageMin: Number(row.age_min),
              ageMax: Number(row.age_max),
              maxDistanceKm: Number(row.max_distance_km),
            },
            {
              age: Number(row.age),
              distanceKm: Number(row.dist_km),
              intent: row.intent,
              activeAt: row.active_at,
              ageMin: 0,
              ageMax: 0,
              maxDistanceKm: 0,
            },
          ),
          row.level,
        ),
      }))
      .sort((a, b) => b.sort - a.sort || newestFirst(a.created_at, b.created_at))
      .map(({ sort: _sort, created_at: _created, ...item }) => item);
    await noteInboxShown(sql, context.userId, items);
    return { items };
  });

// The recipient's own record of who they dismissed, shown struck through at the foot of the Inbox.
// No events and no effect on the other person: they are never told.
export const listDismissed = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const rows = await dismissedRows(sql, context.userId);
    return {
      items: rows.map((row) => ({
        interest_id: row.interest_id,
        sender: {
          profile_id: row.sender_id,
          display_name: row.display_name,
          age: Number(row.age),
          city: row.city,
        },
      })),
    };
  });

// Measurement: the Inbox as the recipient saw it (interest ids, the badge word shown, position and
// banded context of the sender), once per session for the same list. An interest seeded from
// sample-sam is flagged `synthetic` so it can be set apart. No level word is shown to the
// recipient beyond the badge they already see.
async function noteInboxShown(
  sql: Sql,
  userId: string,
  shown: { interest_id: string; sender: { profile_id: string }; badge: string }[],
) {
  const query = sql.query.bind(sql);
  const sid = await sessionId();
  const key = `${sid}:${userId}:${listKey(shown.map((item) => item.interest_id))}`;
  if (shown.length === 0) {
    await emitOnce(query, "inbox_empty", `inbox_empty:${sid}:${userId}`, { user_id: userId });
    return;
  }
  let items: Record<string, unknown>[] = [];
  try {
    const rows = await contextRows(
      sql,
      userId,
      shown.map((item) => item.sender.profile_id),
    );
    const byId = new Map(rows.map((row) => [row.id, row]));
    items = shown.slice(0, 100).map((item, index) => {
      const row = byId.get(item.sender.profile_id);
      const { viewer_intent: _viewer, ...context } = row
        ? exposureContext(row)
        : ({} as Record<string, unknown>);
      return {
        interest_id: item.interest_id,
        position: index + 1,
        badge: item.badge,
        sender_id: item.sender.profile_id,
        ...(isSyntheticInterestId(item.interest_id) ? { synthetic: true } : {}),
        ...context,
      };
    });
  } catch (error) {
    console.error(
      "[events] could not build the inbox context:",
      error instanceof Error ? error.message : error,
    );
  }
  await emitOnce(query, "inbox_displayed", `inbox_displayed:${key}`, {
    user_id: userId,
    session_id: sid,
    count: shown.length,
    items,
  });
}

export const reciprocate = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { interestId: string; level: string; position?: number }) => input)
  .handler(async ({ context, data }) => {
    if (!isLevel(data.level)) return { ok: false as const, code: 400, error: "unknown_level" };
    const sql = await getSql();
    const sid = await sessionId();
    // The spend, the match and their events are one transaction (intents-reciprocate.ts).
    const incoming = await sql<{ sender_id: string }>`
      select sender_id from interests where id = ${data.interestId} and recipient_id = ${context.userId} and status = 'pending'
    `;
    return reciprocateInterest(sql, context.userId, data.interestId, data.level, new Date(), {
      position: listPosition({ position: data.position }).position,
      ...(sid !== "none" ? { sessionId: sid } : {}),
      ...(context.impersonatedBy ? { impersonatedBy: context.impersonatedBy } : {}),
      ...(incoming[0]
        ? { context: await contextFor(sql, context.userId, incoming[0].sender_id) }
        : {}),
    });
  });

/** FREE_RSVP: accept an incoming interest at no cost (intents-reciprocate.ts `acceptInterest`). */
export const acceptFree = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { interestId: string; position?: number }) => input)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const sid = await sessionId();
    const incoming = await sql<{ sender_id: string }>`
      select sender_id from interests where id = ${data.interestId} and recipient_id = ${context.userId} and status = 'pending'
    `;
    return acceptInterest(sql, context.userId, data.interestId, new Date(), {
      position: listPosition({ position: data.position }).position,
      ...(sid !== "none" ? { sessionId: sid } : {}),
      ...(context.impersonatedBy ? { impersonatedBy: context.impersonatedBy } : {}),
      ...(incoming[0] ? { context: await contextFor(sql, context.userId, incoming[0].sender_id) } : {}),
    });
  });

export const unmatch = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { matchId: string }) => input)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const query = sql.query.bind(sql);
    const result = await unmatchPair(query, context.userId, data.matchId);
    if (!result.ok) return result;
    await emit(query, "unmatch", {
      match_id: result.match_id,
      user_id: context.userId,
      initiated_by: context.userId,
      reason: "unmatch",
    });
    return result;
  });

/**
 * Your own tokens per day for the last 7 days (the graph on You). No input at all: the person is the
 * signed-in user, so nobody can ask for someone else's. See intents-allocations.ts.
 */
export const listAllocations = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    return loadAllocations(sql.query.bind(sql), context.userId);
  });

export const listMatches = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    // Each person sees only their own level (owner decision 2026-11-09), so the other person's level
    // is not selected at all. See intents-match-view.ts.
    const rows = await sql<MatchRow>`
      select m.id,
        case when m.user_a_id = ${context.userId} then m.user_b_id else m.user_a_id end as other_id,
        case when m.user_a_id = ${context.userId} then pb.display_name else pa.display_name end as display_name,
        case when m.user_a_id = ${context.userId} then pb.photos->>0 else pa.photos->>0 end as photo,
        case when m.user_a_id = ${context.userId} then m.level_a else m.level_b end as my_level
      from matches m
      join profiles pa on pa.user_id = m.user_a_id
      join profiles pb on pb.user_id = m.user_b_id
      where m.active
        and (m.user_a_id = ${context.userId} or m.user_b_id = ${context.userId})
        and not exists (
          select 1 from blocks b
          where (b.blocker_id = m.user_a_id and b.blocked_id = m.user_b_id)
             or (b.blocker_id = m.user_b_id and b.blocked_id = m.user_a_id)
        )
      order by m.created_at desc
    `;
    return { items: rows.map(matchItem) };
  });

export const listMessages = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((matchId: string) => matchId)
  .handler(async ({ context, data: matchId }) => {
    const sql = await getSql();
    const allowed = await sql<{ id: string }>`
      select id from matches
      where id = ${matchId} and active
        and (user_a_id = ${context.userId} or user_b_id = ${context.userId})
    `;
    if (!allowed[0]) return { ok: false as const, error: "not_in_active_match", messages: [] };
    const messages = await sql<{ id: string; sender_id: string; body: string; flagged: boolean }>`
      select msg.id, msg.sender_id, msg.body,
        exists (
          select 1 from message_flags f
          where f.message_id = msg.id and f.reporter_id = ${context.userId}
        ) as flagged
      from messages msg
      where msg.match_id = ${matchId}
      order by msg.created_at
    `;
    return { ok: true as const, messages };
  });

export const sendMessage = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { matchId: string; body: string }) => input)
  .handler(async ({ context, data }) => {
    const text = data.body.trim();
    if (!text) return { ok: false as const, error: "empty_message" };
    const sql = await getSql();
    const allowed = await sql<{ id: string }>`
      select id from matches
      where id = ${data.matchId} and active
        and (user_a_id = ${context.userId} or user_b_id = ${context.userId})
    `;
    if (!allowed[0]) return { ok: false as const, error: "not_in_active_match" };
    const prior = await sql<{
      id: string;
    }>`select id from messages where match_id = ${data.matchId} limit 1`;
    const id = `msg-${crypto.randomUUID()}`;
    await sql`
      insert into messages (id, match_id, sender_id, body)
      values (${id}, ${data.matchId}, ${context.userId}, ${text})
    `;
    await emit(sql.query.bind(sql), "message_sent", {
      match_id: data.matchId,
      sender_id: context.userId,
      message_length: text.length,
      is_first_message: prior.length === 0,
    });
    return { ok: true as const, id, body: text };
  });

export const flagMessage = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { messageId: string }) => input)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const rows = await sql<{
      id: string;
      match_id: string;
      sender_id: string;
      body: string;
      active: boolean;
      user_a_id: string;
      user_b_id: string;
    }>`
      select msg.id, msg.match_id, msg.sender_id, msg.body, m.active, m.user_a_id, m.user_b_id
      from messages msg
      join matches m on m.id = msg.match_id
      where msg.id = ${data.messageId}
    `;
    const row = rows[0];
    const inMatch = row && (row.user_a_id === context.userId || row.user_b_id === context.userId);
    if (!row || !inMatch || !row.active)
      return { ok: false as const, error: "not_in_active_match" };
    if (row.sender_id === context.userId) return { ok: false as const, error: "cannot_flag_own" };
    const id = `flag-${crypto.randomUUID()}`;
    await sql`
      insert into message_flags (id, match_id, message_id, reporter_id, sender_id, body)
      values (${id}, ${row.match_id}, ${row.id}, ${context.userId}, ${row.sender_id}, ${row.body})
      on conflict (reporter_id, message_id) do nothing
    `;
    await emit(sql.query.bind(sql), "message_flagged", {
      match_id: row.match_id,
      message_id: row.id,
      reporter_id: context.userId,
      sender_id: row.sender_id,
      message_length: row.body.length,
    });
    return { ok: true as const, notified: false, refunded: false, closed: false };
  });

export const noteChoiceOpened = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { profileId: string; position?: number; list?: string }) => input)
  .handler(async ({ context, data }) => {
    if (!profileId.safeParse(data.profileId).success) return { ok: false as const };
    const sql = await getSql();
    // Same daily reset as a spend, so the balance recorded here is the real one for today.
    await rollDay(sql.query.bind(sql), context.userId);
    const account = await sql<{ balance: number; daily_spend: number }>`
      select balance, daily_spend from token_accounts where user_id = ${context.userId}
    `;
    const row = account[0];
    await emit(sql.query.bind(sql), "interest_choice_opened", {
      user_id: context.userId,
      profile_id: data.profileId,
      balance: Number(row?.balance ?? 0),
      daily_spend_remaining: Math.max(0, 10 - Number(row?.daily_spend ?? 0)),
      ...listPosition(data),
      ...(await contextFor(sql, context.userId, data.profileId)),
    });
    return { ok: true as const };
  });

export const noteInterestOpened = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { interestId: string }) => input)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const rows = await sql<{ sender_id: string; level: string }>`
      select sender_id, level from interests
      where id = ${data.interestId} and recipient_id = ${context.userId}
    `;
    const row = rows[0];
    if (!row) return { ok: false as const };
    // Once per interest: opening the same interest again is not a new open.
    await emitOnce(sql.query.bind(sql), "interest_opened", `interest_opened:${data.interestId}`, {
      recipient_id: context.userId,
      interest_id: data.interestId,
      sender_id: row.sender_id,
      level: row.level,
      ...(await contextFor(sql, context.userId, row.sender_id)),
    });
    return { ok: true as const };
  });

// ── Owner "act as" admin surface (god-mode, testing only; CLAUDE.md) ─────────
// Read-only, owner-only, behind requireGodMode (owner + DEMO_MODE; fail closed otherwise). These let
// the owner SEE everyone to choose who to act as and to inspect a profile. There is no write path
// here: acting "as" someone drives the normal server functions through the client act-as id, so the
// allowance, costs, 409s, expiry and one-match-per-pair all still apply (no bypass).

type AdminUserRow = {
  user_id: string;
  display_name: string;
  age: number | null;
  city: string | null;
  intent: string | null;
  gender: string | null;
  balance: number;
  daily_spend: number;
};

export const adminListUsers = createServerFn({ method: "GET" }).handler(async () => {
  const { requireGodMode } = await import("@/lib/auth/verify.server");
  const { assertSameSiteRequest } = await import("@/lib/auth/isolation.server");
  assertSameSiteRequest();
  await requireGodMode();
  const sql = await getSql();
  // 2026-11-17 (owner decision): god-mode drives the demo profiles only — real testers are
  // off-limits, never listed here (see also the matching check in resolveCallerId).
  const rows = await sql<AdminUserRow>`
    select p.user_id, p.display_name, p.age, p.city, p.intent, p.gender,
           coalesce(a.balance, 0)::int as balance, coalesce(a.daily_spend, 0)::int as daily_spend
    from profiles p
    left join token_accounts a on a.user_id = p.user_id
    where p.is_sample
    order by p.display_name asc, p.user_id asc
  `;
  return rows.map((r) => ({
    userId: r.user_id,
    displayName: r.display_name,
    age: r.age,
    city: r.city,
    intent: r.intent,
    gender: r.gender,
    balance: Number(r.balance),
    dailySpend: Number(r.daily_spend),
  }));
});

type AdminProfileRow = {
  user_id: string;
  display_name: string;
  age: number | null;
  city: string | null;
  intent: string | null;
  gender: string | null;
  bio: string | null;
  show_me: string | null;
  copy_mode: string | null;
  casual_style: string | null;
};

export const adminGetProfile = createServerFn({ method: "GET" })
  .validator((input: { userId: string }) => ({ userId: profileId.parse(input?.userId) }))
  .handler(async ({ data }) => {
    const { requireGodMode } = await import("@/lib/auth/verify.server");
    const { assertSameSiteRequest } = await import("@/lib/auth/isolation.server");
    assertSameSiteRequest();
    await requireGodMode();
    const sql = await getSql();
    // 2026-11-17 (owner decision): a real tester's profile is off-limits here too, not only
    // absent from the list — this is the same server function a hand-crafted userId could hit.
    const profile =
      (
        await sql<AdminProfileRow>`
          select user_id, display_name, age, city, intent, gender, bio, show_me, copy_mode, casual_style
          from profiles where user_id = ${data.userId} and is_sample
        `
      )[0] ?? null;
    if (!profile) return { ok: false as const, error: "not_found" };
    const account =
      (
        await sql<{ balance: number; daily_spend: number }>`
          select balance::int as balance, daily_spend::int as daily_spend
          from token_accounts where user_id = ${data.userId}
        `
      )[0] ?? null;
    const pendingInbox =
      (
        await sql<{ count: number }>`
          select count(*)::int as count from interests
          where recipient_id = ${data.userId} and status = 'pending'
        `
      )[0]?.count ?? 0;
    const matches =
      (
        await sql<{ count: number }>`
          select count(*)::int as count from matches
          where (user_a_id = ${data.userId} or user_b_id = ${data.userId}) and active = true
        `
      )[0]?.count ?? 0;
    return {
      ok: true as const,
      profile,
      account,
      pendingInbox: Number(pendingInbox),
      matches: Number(matches),
    };
  });
