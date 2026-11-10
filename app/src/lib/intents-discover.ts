/**
 * The candidate queries behind Discover and Inbox (docs/14 hard filters). The score and order
 * are applied by the callers. Kept here so they can be tested on their own.
 *
 * DISC-01: distance is the distance between the two people (intents-geo.ts, with the old
 * `distance_km` as the fallback); activity is `last_active_at` or, failing that, `updated_at`;
 * and a person who already has a pending interest to the viewer is not in Discover (they are
 * in the Inbox). Anyone the viewer has a match with, active or ended, is not in Discover either:
 * an active match is in Chat, and one match per pair is final (matches_one_per_pair). A dismissal
 * hides the pair from each other's Discover for good, whoever dismissed (owner decision
 * 2026-11-01): the sender cannot tell from the person reappearing, and cannot send again.
 */
import type { Sql } from "./db";
import type { ContextRow } from "./intents-context.ts";
import { DIST_ME_TO_P, DIST_P_TO_ME } from "./intents-geo.ts";

export type DiscoverRow = {
  user_id: string;
  display_name: string;
  age: number;
  city: string;
  /** First photo, for the live Discover ring. */
  photo: string | null;
  dist_km: number;
  intent: string;
  updated_at: string;
  active_at: string;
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
};

export function discoverRows(sql: Sql, userId: string) {
  return sql.query<DiscoverRow>(
    `select p.user_id, p.display_name, p.age, p.city, p.photos->>0 as photo, ${DIST_ME_TO_P} as dist_km, p.intent, p.updated_at,
            coalesce(p.last_active_at, p.updated_at) as active_at,
            me.age_min, me.age_max, me.max_distance_km, me.intent as viewer_intent,
            me.intent_dealbreaker as viewer_deal, p.intent_dealbreaker as other_deal,
            me.show_me as viewer_show_me, me.gender as viewer_gender,
            p.show_me as other_show_me, p.gender as other_gender
     from profiles p
     join profiles me on me.user_id = $1
     where p.user_id <> me.user_id
       and jsonb_array_length(coalesce(p.photos, '[]'::jsonb)) >= 1
       and jsonb_array_length(coalesce(me.photos, '[]'::jsonb)) >= 1
       and length(trim(p.city)) > 0
       and length(trim(me.city)) > 0
       and p.age between me.age_min and me.age_max
       and me.age between p.age_min and p.age_max
       and ${DIST_ME_TO_P} <= me.max_distance_km
       and ${DIST_P_TO_ME} <= p.max_distance_km
       and not exists (
         select 1 from interests i
         where i.sender_id = me.user_id and i.recipient_id = p.user_id and i.status = 'pending'
       )
       and not exists (
         select 1 from interests i
         where i.sender_id = p.user_id and i.recipient_id = me.user_id and i.status = 'pending'
       )
       and not exists (
         select 1 from interests i
         where i.status = 'dismissed'
           and ((i.recipient_id = me.user_id and i.sender_id = p.user_id)
             or (i.recipient_id = p.user_id and i.sender_id = me.user_id))
       )
       and not exists (
         select 1 from blocks b
         where (b.blocker_id = me.user_id and b.blocked_id = p.user_id)
            or (b.blocker_id = p.user_id and b.blocked_id = me.user_id)
       )
       and not exists (
         select 1 from matches m
         where (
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
       )`,
    [userId],
  );
}

export type InboxRow = {
  interest_id: string;
  level: string;
  created_at: string;
  display_name: string;
  age: number;
  city: string;
  /** First photo, for the Inbox card avatar. */
  photo: string | null;
  sender_id: string;
  dist_km: number;
  intent: string;
  updated_at: string;
  active_at: string;
  age_min: number;
  age_max: number;
  max_distance_km: number;
  viewer_intent: string;
  viewer_deal: string | null;
  other_deal: string | null;
};

export function inboxRows(sql: Sql, userId: string) {
  return sql.query<InboxRow>(
    `select i.id as interest_id, i.level, i.created_at,
            p.display_name, p.age, p.city, p.photos->>0 as photo, i.sender_id, ${DIST_ME_TO_P} as dist_km, p.intent, p.updated_at,
            coalesce(p.last_active_at, p.updated_at) as active_at,
            me.age_min, me.age_max, me.max_distance_km, me.intent as viewer_intent,
            me.intent_dealbreaker as viewer_deal, p.intent_dealbreaker as other_deal
     from interests i
     join profiles p on p.user_id = i.sender_id
     join profiles me on me.user_id = $1
     where i.recipient_id = me.user_id
       and i.status = 'pending'
       and jsonb_array_length(coalesce(p.photos, '[]'::jsonb)) >= 1
       and jsonb_array_length(coalesce(me.photos, '[]'::jsonb)) >= 1
       and length(trim(p.city)) > 0
       and p.age between me.age_min and me.age_max
       and me.age between p.age_min and p.age_max
       and ${DIST_ME_TO_P} <= me.max_distance_km
       and ${DIST_P_TO_ME} <= p.max_distance_km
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
       )`,
    [userId],
  );
}

export type DismissedRow = {
  interest_id: string;
  sender_id: string;
  display_name: string;
  age: number;
  city: string;
};

/**
 * The people whose interest the viewer dismissed ("Not for me"), newest first, for the recipient's
 * own Inbox (owner decision 2026-11-01). Display only: name, age and city, no badge, no actions.
 * Nobody is told. A person the viewer later blocked or reported is left out, like in the Inbox.
 */
export function dismissedRows(sql: Sql, userId: string) {
  return sql.query<DismissedRow>(
    `select i.id as interest_id, i.sender_id, p.display_name, p.age, p.city
     from interests i
     join profiles p on p.user_id = i.sender_id
     where i.recipient_id = $1
       and i.status = 'dismissed'
       and not exists (
         select 1 from blocks b
         where (b.blocker_id = $1 and b.blocked_id = p.user_id)
            or (b.blocker_id = p.user_id and b.blocked_id = $1)
       )
       and not exists (
         select 1 from reports r
         where r.reporter_id = $1 and r.reported_id = p.user_id
       )
     order by i.updated_at desc
     limit 50`,
    [userId],
  );
}

/**
 * DISC-01, D3: the last time the person used the app. Written at most once an hour, so it costs
 * one cheap statement per app load. Does not touch `updated_at`.
 */
export function touchLastActive(sql: Sql, userId: string) {
  return sql.query(
    `update profiles set last_active_at = now()
     where user_id = $1
       and (last_active_at is null or last_active_at < now() - interval '1 hour')`,
    [userId],
  );
}

/**
 * Measurement context for candidates as the viewer sees them: the same compatibility inputs
 * Discover and Inbox use (so the band is the band of the real score) plus a few facts about the
 * candidate's profile. No hard filters: it is for describing a profile that was shown or acted on,
 * not for choosing who is shown. Read-only. See `exposureContext` in intents-context.ts.
 */
export function contextRows(sql: Sql, viewerId: string, candidateIds: string[]) {
  if (candidateIds.length === 0) return Promise.resolve([] as (ContextRow & { id: string })[]);
  return sql.query<ContextRow & { id: string }>(
    `select p.user_id as id, me.intent as viewer_intent, p.intent, p.age, ${DIST_ME_TO_P} as dist_km,
            coalesce(p.last_active_at, p.updated_at) as active_at,
            me.age_min, me.age_max, me.max_distance_km,
            p.updated_at, p.gender, length(trim(p.bio)) > 0 as has_bio,
            jsonb_array_length(coalesce(p.prompts, '[]'::jsonb)) as prompt_count,
            jsonb_array_length(coalesce(p.interests, '[]'::jsonb)) as interest_count,
            jsonb_array_length(coalesce(p.photos, '[]'::jsonb)) as photo_count,
            p.copy_mode, p.casual_style
     from profiles p join profiles me on me.user_id = $1
     where p.user_id = any($2::text[])`,
    [viewerId, candidateIds],
  );
}
