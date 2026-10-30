import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import { blockPair, fileReport, hideReported } from "@/lib/intents-safety";
import { record, recordOnce } from "@/lib/intents-events";
import { changedCriteria, filteredOutCounts, listKey } from "@/lib/intents-analytics";
import { refundNote } from "@/lib/intents-notices";
import { ownsPhotos, pruneRemovedPhotos, storePhoto } from "@/lib/intents-photos";
import { cleanDetails, cleanPhotos, cleanPreferences, GENDERS, INTENTS, type Preferences, type ProfileDetails, type Prompt } from "@/lib/intents-profile";
import { compatibility, inboxKey } from "@/lib/intents-score";
import { genderCompatible, intentCompatible } from "@/lib/intents-profile";
import { unmatchPair } from "@/lib/intents-unmatch";
import { badgeWord, setCopyMode, viewerCopyMode, visibleCasualStyle } from "@/lib/intents-mode";
import {
  allocateInterest,
  dayKey,
  expireDue,
  isLevel,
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
    await recordOnce(sql.query.bind(sql), "session_start", `session_start:${sid}`, { user_id: context.userId, session_id: sid });
    if (!profiles[0]) return { profile: null, balance: 10, demoMode: demoMode() };
    await ensureAccount(context.userId);
    await expireDue(sql.query.bind(sql));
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
    };
  });

export const saveProfile = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(asProfile)
  .handler(async ({ context, data }) => {
    if (!data.displayName || !data.city) return { ok: false as const, error: "incomplete" };
    if (!Number.isFinite(data.age) || data.age < 18) return { ok: false as const, error: "age" };
    if (!INTENTS.includes(data.intent)) return { ok: false as const, error: "intent" };
    if (data.ageMin > data.ageMax || data.maxDistanceKm <= 0) return { ok: false as const, error: "preferences" };
    if (data.gender && !(GENDERS as readonly string[]).includes(data.gender)) return { ok: false as const, error: "gender" };

    const sql = await getSql();
    const existing = await sql<{ user_id: string }>`select user_id from profiles where user_id = ${context.userId}`;
    await sql`
      insert into profiles (
        user_id, display_name, age, city, intent, age_min, age_max, max_distance_km, is_sample, gender,
        distance_km
      ) values (
        ${context.userId}, ${data.displayName}, ${data.age}, ${data.city}, ${data.intent},
        ${data.ageMin}, ${data.ageMax}, ${data.maxDistanceKm}, false, ${data.gender || null},
        ${demoMode() ? 0 : 12}
      )
      on conflict (user_id) do update set
        display_name = excluded.display_name,
        age = excluded.age,
        city = excluded.city,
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
      await record(sql.query.bind(sql), "onboarding_completed", { user_id: context.userId });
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
      await record(sql.query.bind(sql), "search_criteria_changed", { user_id: context.userId, fields });
    }
    return { ok: true as const };
  });

export const savePhotos = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { photos: unknown }) => input)
  .handler(async ({ context, data }) => {
    const clean = cleanPhotos(data.photos);
    if (!clean.ok) return clean;
    const sql = await getSql();
    const query = sql.query.bind(sql);
    // photo_files.owner_id references profiles, and a kept /photos/ path must be the caller's own.
    const profile = await sql<{ user_id: string }>`select user_id from profiles where user_id = ${context.userId}`;
    if (!profile[0]) return { ok: false as const, error: "incomplete" };
    if (!(await ownsPhotos(query, context.userId, clean.data))) return { ok: false as const, error: "photos" };
    const stored: string[] = [];
    for (const photo of clean.data) {
      stored.push(photo.startsWith("data:") ? await storePhoto(query, context.userId, photo) : photo);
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
    return { ok: true as const, photos: stored };
  });

export const getPerson = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .validator((userId: string) => userId)
  .handler(async ({ context, data: userId }) => {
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
    const rows = await sql<{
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
    }>`
      select user_id, display_name, age, city, distance_km, intent, bio, height_cm, kids, smoking, drinking, prompts, photos,
             interests
      from profiles where user_id = ${userId}
    `;
    const person = rows[0];
    const viewerMode = await viewerCopyMode(sql.query.bind(sql), context.userId);
    const theirMode = await sql<{ copy_mode: string; casual_style: string | null }>`
      select copy_mode, casual_style from profiles where user_id = ${userId}
    `;
    if (!person) return { ok: false as const, error: "hidden" };
    const sid = await sessionId();
    await recordOnce(sql.query.bind(sql), "profile_viewed", `profile_viewed:${sid}:${context.userId}:${userId}`, {
      user_id: context.userId,
      profile_id: userId,
      session_id: sid,
    });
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
        ...person,
        age: Number(person.age),
        distance_km: Number(person.distance_km),
        height_cm: person.height_cm == null ? null : Number(person.height_cm),
        prompts: Array.isArray(person.prompts) ? person.prompts : [],
        photos: Array.isArray(person.photos) ? person.photos : [],
        interests: Array.isArray(person.interests) ? person.interests : [],
      },
      badge: incoming[0] ? badgeWord(incoming[0].level, viewerMode) : null,
      casual_style: visibleCasualStyle(viewerMode, theirMode[0]?.copy_mode, theirMode[0]?.casual_style),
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
  .validator((input: { userId: string }) => input)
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
    return { ok: true as const, refunded: false };
  });

export const listRefundNotes = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    await expireDue(sql.query.bind(sql));
    const rows = await sql<{ id: string; props: { profile_id?: string; amount_refunded?: number } }>`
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
        ? await sql<{ display_name: string }>`select display_name from profiles where user_id = ${profileId}`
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
    await expireDue(sql.query.bind(sql));
    const mine = await sql<{ photos: unknown }>`select photos from profiles where user_id = ${context.userId}`;
    const minePhotos = Array.isArray(mine[0]?.photos) ? mine[0].photos : [];
    if (minePhotos.length === 0) return { items: [], incomplete: "photo" as const };
    const rows = await sql<{
      user_id: string;
      display_name: string;
      age: number;
      city: string;
      distance_km: number;
      intent: string;
      updated_at: string;
      age_min: number;
      age_max: number;
      max_distance_km: number;
      viewer_intent: string;
      viewer_deal: string | null;
      other_deal: string | null;
      viewer_show_me: string;
      viewer_gender: string | null;
      other_show_me: string;
      other_gender: string | null;
    }>`
      select p.user_id, p.display_name, p.age, p.city, p.distance_km, p.intent, p.updated_at,
             me.age_min, me.age_max, me.max_distance_km, me.intent as viewer_intent,
             me.intent_dealbreaker as viewer_deal, p.intent_dealbreaker as other_deal,
             me.show_me as viewer_show_me, me.gender as viewer_gender,
             p.show_me as other_show_me, p.gender as other_gender
      from profiles p
      join profiles me on me.user_id = ${context.userId}
      where p.user_id <> me.user_id
        and jsonb_array_length(coalesce(p.photos, '[]'::jsonb)) >= 1
        and jsonb_array_length(coalesce(me.photos, '[]'::jsonb)) >= 1
        and length(trim(p.city)) > 0
        and length(trim(me.city)) > 0
        and p.age between me.age_min and me.age_max
        and me.age between p.age_min and p.age_max
        and p.distance_km <= me.max_distance_km
        and me.distance_km <= p.max_distance_km
        and not exists (
          select 1 from interests i
          where i.sender_id = me.user_id and i.recipient_id = p.user_id and i.status = 'pending'
        )
        and not exists (
          select 1 from interests i
          where i.status = 'dismissed' and i.recipient_id = me.user_id and i.sender_id = p.user_id
        )
        and not exists (
          select 1 from blocks b
          where (b.blocker_id = me.user_id and b.blocked_id = p.user_id)
             or (b.blocker_id = p.user_id and b.blocked_id = me.user_id)
        )
        and not exists (
          select 1 from matches m
          where m.active = false
            and (
              (m.user_a_id = me.user_id and m.user_b_id = p.user_id)
              or (m.user_a_id = p.user_id and m.user_b_id = me.user_id)
            )
        )
        and not exists (
          select 1 from passes s
          where s.user_id = me.user_id and s.passed_id = p.user_id
        )
        and not exists (
          select 1 from reports r
          where r.reporter_id = me.user_id and r.reported_id = p.user_id
        )
      `;
    const items = rows
      .filter((row) => intentCompatible(row.viewer_intent, row.viewer_deal, row.intent, row.other_deal))
      // Both ways, like age (migration 0017; owner-approved, Discover only — not the Inbox).
      .filter((row) => genderCompatible(row.viewer_show_me, row.viewer_gender, row.other_show_me, row.other_gender))
      .map((row) => ({
        user_id: row.user_id,
        display_name: row.display_name,
        age: Number(row.age),
        city: row.city,
        distance_km: Number(row.distance_km),
        sort: compatibility(
          {
            age: 0,
            distanceKm: 0,
            intent: row.viewer_intent,
            activeAt: row.updated_at,
            ageMin: Number(row.age_min),
            ageMax: Number(row.age_max),
            maxDistanceKm: Number(row.max_distance_km),
          },
          {
            age: Number(row.age),
            distanceKm: Number(row.distance_km),
            intent: row.intent,
            activeAt: row.updated_at,
            ageMin: 0,
            ageMax: 0,
            maxDistanceKm: 0,
          },
        ),
        updated_at: row.updated_at,
      }))
      .sort((a, b) => b.sort - a.sort || String(b.updated_at).localeCompare(String(a.updated_at)))
      .map(({ sort: _sort, updated_at: _updated, ...item }) => item);
    await noteDiscoverShown(sql.query.bind(sql), context.userId, items.map((item) => item.user_id));
    return { items, incomplete: null };
  });

// Demo Stage D: profiles_displayed (list size) and profiles_filtered_out (counts
// by reason), once per session for the same list. A separate read-only count;
// the Discover query and order above are unchanged.
async function noteDiscoverShown(query: (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>, userId: string, shown: string[]) {
  const sid = await sessionId();
  const key = `${sid}:${userId}:${listKey(shown)}`;
  const fresh = await recordOnce(query, "profiles_displayed", `profiles_displayed:${key}`, {
    user_id: userId,
    session_id: sid,
    count: shown.length,
  });
  if (!fresh) return;
  const viewer = (await query(`select intent, intent_dealbreaker, show_me, gender from profiles where user_id = $1`, [userId]))[0];
  const candidates = await query(
    `select p.user_id,
            jsonb_array_length(coalesce(p.photos, '[]'::jsonb)) >= 1 and length(trim(p.city)) > 0 as has_photo,
            (p.age between me.age_min and me.age_max and me.age between p.age_min and p.age_max) as age_ok,
            (p.distance_km <= me.max_distance_km and me.distance_km <= p.max_distance_km) as distance_ok,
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
  await record(query, "profiles_filtered_out", { user_id: userId, session_id: sid, ...counts });
}

const interestSchema = z.object({
  recipientId: z.string().min(1),
  level: z.enum(["standard", "high", "strong"]),
});

export const sendInterest = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => interestSchema.parse(input))
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    return allocateInterest(sql, context.userId, data.recipientId, data.level);
  });

export const dismissInterest = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { interestId: string }) => input)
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
    await record(sql.query.bind(sql), "interest_dismissed", {
      recipient_id: context.userId,
      interest_id: row.id,
      sender_id: row.sender_id,
      level: row.level,
    });
    return { ok: true as const, refunded: false };
  });

export const blockPerson = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { otherId: string; context?: string }) => input)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const query = sql.query.bind(sql);
    const result = await blockPair(query, context.userId, data.otherId);
    if (!result.ok) return result;
    const place = data.context === "match" ? "match" : "interest";
    await record(query, "block", {
      blocker_id: context.userId,
      blocked_id: data.otherId,
      context: place,
    });
    for (const row of result.closed) {
      if (String(row.recipient_id) !== context.userId) continue;
      await record(query, "interest_blocked", {
        recipient_id: context.userId,
        sender_id: row.sender_id,
        interest_id: row.id,
        level: row.level,
      });
    }
    return { ok: true as const, blocked: true, notified: false, refunded: false };
  });

export const reportPerson = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { otherId: string; reason: string; note?: string; interestId?: string; matchId?: string }) => input)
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
      const matches = await sql<{ user_a_id: string; user_b_id: string; level_a: string; level_b: string }>`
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
    const result = await fileReport(query, context.userId, data.otherId, data.reason, data.note ?? "", {
      level,
      messages,
    });
    if (!result.ok) return result;
    await hideReported(query, context.userId, data.otherId);
    await record(query, "report", {
      reporter_id: context.userId,
      reported_id: data.otherId,
      reason: data.reason,
      context: data.matchId ? "match" : data.interestId ? "interest" : "other",
    });
    if (data.interestId && level) {
      await record(query, "interest_reported", {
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
    await expireDue(sql.query.bind(sql));
    const viewerMode = await viewerCopyMode(sql.query.bind(sql), context.userId);
    const rows = await sql<{
      interest_id: string;
      level: InterestLevel;
      created_at: string;
      display_name: string;
      age: number;
      city: string;
      sender_id: string;
      distance_km: number;
      intent: string;
      updated_at: string;
      age_min: number;
      age_max: number;
      max_distance_km: number;
      viewer_intent: string;
      viewer_deal: string | null;
      other_deal: string | null;
    }>`
      select i.id as interest_id, i.level, i.created_at,
             p.display_name, p.age, p.city, i.sender_id, p.distance_km, p.intent, p.updated_at,
             me.age_min, me.age_max, me.max_distance_km, me.intent as viewer_intent,
             me.intent_dealbreaker as viewer_deal, p.intent_dealbreaker as other_deal
      from interests i
      join profiles p on p.user_id = i.sender_id
      join profiles me on me.user_id = ${context.userId}
      where i.recipient_id = me.user_id
        and i.status = 'pending'
        and coalesce(p.photo, '') <> ''
        and coalesce(me.photo, '') <> ''
        and length(trim(p.city)) > 0
        and p.age between me.age_min and me.age_max
        and me.age between p.age_min and p.age_max
        and p.distance_km <= me.max_distance_km
        and me.distance_km <= p.max_distance_km
        and not exists (
          select 1 from blocks b
          where (b.blocker_id = me.user_id and b.blocked_id = p.user_id)
             or (b.blocker_id = p.user_id and b.blocked_id = me.user_id)
        )
        and not exists (
          select 1 from reports r
          where r.reporter_id = me.user_id and r.reported_id = p.user_id
        )
        and not exists (
          select 1 from matches m
          where m.active = false
            and (
              (m.user_a_id = me.user_id and m.user_b_id = p.user_id)
              or (m.user_a_id = p.user_id and m.user_b_id = me.user_id)
            )
        )
    `;
    const items = rows
      .filter((row) => intentCompatible(row.viewer_intent, row.viewer_deal, row.intent, row.other_deal))
      .map((row) => ({
        interest_id: row.interest_id,
        sender: {
          profile_id: row.sender_id,
          display_name: row.display_name,
          age: Number(row.age),
          city: row.city,
        },
        badge: badgeWord(row.level, viewerMode),
        created_at: row.created_at,
        sort: inboxKey(
          compatibility(
            {
              age: 0,
              distanceKm: 0,
              intent: row.viewer_intent,
              activeAt: row.updated_at,
              ageMin: Number(row.age_min),
              ageMax: Number(row.age_max),
              maxDistanceKm: Number(row.max_distance_km),
            },
            {
              age: Number(row.age),
              distanceKm: Number(row.distance_km),
              intent: row.intent,
              activeAt: row.updated_at,
              ageMin: 0,
              ageMax: 0,
              maxDistanceKm: 0,
            },
          ),
          row.level,
        ),
      }))
      .sort((a, b) => b.sort - a.sort || String(b.created_at).localeCompare(String(a.created_at)))
      .map(({ sort: _sort, created_at: _created, ...item }) => item);
    return { items };
  });

export const reciprocate = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { interestId: string; level: string }) => input)
  .handler(async ({ context, data }) => {
    if (!isLevel(data.level)) return { ok: false as const, code: 400, error: "unknown_level" };
    const sql = await getSql();
    const incoming = await sql<{ id: string; sender_id: string; level: InterestLevel }>`
      select id, sender_id, level from interests
      where id = ${data.interestId} and recipient_id = ${context.userId} and status = 'pending'
    `;
    const row = incoming[0];
    if (!row) return { ok: false as const, code: 404, error: "interest_not_found" };

    const back = await allocateInterest(sql, context.userId, row.sender_id, data.level);
    if (!back.ok) return back;

    await sql`
      update interests set status = 'matched', updated_at = now()
      where id = ${row.id} or id = ${back.interest_id}
    `;
    // matches_one_per_pair (migration 0013) allows one match per pair. A
    // concurrent reciprocate (double tap) can still get here second: keep the
    // existing match rather than failing after the tokens are spent.
    const created = await sql<{ id: string }>`
      insert into matches (id, user_a_id, user_b_id, level_a, level_b)
      values (${`match-${crypto.randomUUID()}`}, ${row.sender_id}, ${context.userId}, ${row.level}, ${data.level})
      on conflict do nothing
      returning id
    `;
    if (!created[0]) {
      const existing = await sql<{ id: string }>`
        select id from matches
        where (user_a_id = ${row.sender_id} and user_b_id = ${context.userId})
           or (user_a_id = ${context.userId} and user_b_id = ${row.sender_id})
      `;
      return { ok: true as const, match_id: existing[0].id, refunded: false };
    }
    const matchId = created[0].id;
    const query = sql.query.bind(sql);
    await record(query, "interest_reciprocated", {
      recipient_id: context.userId,
      sender_id: row.sender_id,
      original_interest_id: row.id,
      reciprocal_level: data.level,
      reciprocal_cost: back.cost,
    });
    await record(query, "match_created", {
      match_id: matchId,
      user_a_id: row.sender_id,
      user_b_id: context.userId,
      level_a: row.level,
      level_b: data.level,
    });
    return { ok: true as const, match_id: matchId, refunded: false };
  });

export const unmatch = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: { matchId: string }) => input)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const query = sql.query.bind(sql);
    const result = await unmatchPair(query, context.userId, data.matchId);
    if (!result.ok) return result;
    await record(query, "unmatch", {
      match_id: result.match_id,
      user_id: context.userId,
      initiated_by: context.userId,
    });
    return result;
  });

export const listMatches = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const viewerMode = await viewerCopyMode(sql.query.bind(sql), context.userId);
    const rows = await sql<{
      id: string;
      other_id: string;
      display_name: string;
      my_level: InterestLevel;
      their_level: InterestLevel;
    }>`
      select m.id,
        case when m.user_a_id = ${context.userId} then m.user_b_id else m.user_a_id end as other_id,
        case when m.user_a_id = ${context.userId} then pb.display_name else pa.display_name end as display_name,
        case when m.user_a_id = ${context.userId} then m.level_a else m.level_b end as my_level,
        case when m.user_a_id = ${context.userId} then m.level_b else m.level_a end as their_level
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
    return {
      items: rows.map((row) => ({
        id: row.id,
        other_id: row.other_id,
        display_name: row.display_name,
        my_badge: badgeWord(row.my_level, viewerMode),
        their_badge: badgeWord(row.their_level, viewerMode),
      })),
    };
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
    const prior = await sql<{ id: string }>`select id from messages where match_id = ${data.matchId} limit 1`;
    const id = `msg-${crypto.randomUUID()}`;
    await sql`
      insert into messages (id, match_id, sender_id, body)
      values (${id}, ${data.matchId}, ${context.userId}, ${text})
    `;
    await record(sql.query.bind(sql), "message_sent", {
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
    if (!row || !inMatch || !row.active) return { ok: false as const, error: "not_in_active_match" };
    if (row.sender_id === context.userId) return { ok: false as const, error: "cannot_flag_own" };
    const id = `flag-${crypto.randomUUID()}`;
    await sql`
      insert into message_flags (id, match_id, message_id, reporter_id, sender_id, body)
      values (${id}, ${row.match_id}, ${row.id}, ${context.userId}, ${row.sender_id}, ${row.body})
      on conflict (reporter_id, message_id) do nothing
    `;
    await record(sql.query.bind(sql), "message_flagged", {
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
  .validator((input: { profileId: string }) => input)
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const account = await sql<{ balance: number; daily_spend: number }>`
      select balance, daily_spend from token_accounts where user_id = ${context.userId}
    `;
    const row = account[0];
    await record(sql.query.bind(sql), "interest_choice_opened", {
      user_id: context.userId,
      profile_id: data.profileId,
      balance: Number(row?.balance ?? 0),
      daily_spend_remaining: Math.max(0, 10 - Number(row?.daily_spend ?? 0)),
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
    await record(sql.query.bind(sql), "interest_opened", {
      recipient_id: context.userId,
      interest_id: data.interestId,
      sender_id: row.sender_id,
      level: row.level,
    });
    return { ok: true as const };
  });
