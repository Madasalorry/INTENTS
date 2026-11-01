/**
 * Retention, deletion and anonymising (docs/demo/RETENTION.md: the approved Balanced package).
 *
 *   deleteAccount        on request, one transaction: the person and everything of theirs goes, the
 *                        other person's side of a conversation stays for the 30 days below, and the
 *                        event log keeps its counts but loses the identity.
 *   runRetentionPurge    daily: messages 30 days after a match ends, copied report and flag text 90
 *                        days after it was made, expired sessions and login tokens.
 *   anonymiseAllEvents   end of the beta: every person's id in the event log becomes an irreversible
 *                        token. Counts, funnels and the number of testers stay as they were.
 *
 * Nothing here changes a product rule. The one place it touches tokens is that an interest sent TO a
 * person who is erased is expired with the same refund expiry already gives (it can never be
 * answered), instead of silently disappearing with the cost lost.
 *
 * The event log is append-only by design. Replacing an id with a token (erasure) is the one
 * deliberate exception: it never adds, removes or re-orders an event, and the token cannot be
 * traced back because nothing stores the mapping.
 */

import { isSyntheticInterestId, record } from "./intents-events.ts";

type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;
type Db = {
  query: Query;
  transaction<T>(fn: (tx: { query: Query }) => Promise<T>): Promise<T>;
};

/** Messages are deleted this long after the match they belong to ended. */
export const MESSAGE_DAYS_AFTER_MATCH_ENDS = 30;
/** Copied message text in reports and flags is deleted this long after it was made. */
export const REPORT_TEXT_DAYS = 90;
export const ERASED_PREFIX = "erased-";

const DAY_MS = 86_400_000;
const days = (n: number) => n * DAY_MS;
export const erasedToken = () => `${ERASED_PREFIX}${crypto.randomUUID()}`;
const num = (v: unknown) => Number(v ?? 0);

// ---------------------------------------------------------------- the event log

const regexEscape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Replaces one person's id with `token` everywhere in the event log: the two id columns, every place
 * the id appears as a whole JSON value (including inside lists), the id embedded in the seeded
 * interest's id, and the "once per" keys. Whole-value matching means an id that happens to be part
 * of another word is never touched. Returns how many events changed.
 */
export async function eraseInEvents(tx: { query: Query }, id: string, token: string): Promise<number> {
  const quoted = JSON.stringify(id);
  const quotedToken = JSON.stringify(token);
  const quotedSeed = JSON.stringify(`seed-${id}`);
  const quotedSeedToken = JSON.stringify(`seed-${token}`);
  const key = (value: string) => `(^|:)${regexEscape(value)}(:|$)`;

  const changed = new Set<string>();
  const run = async (text: string, params: unknown[]) => {
    for (const row of await tx.query(text, params)) changed.add(String(row.id));
  };
  await run(`update events set user_id = $2 where user_id = $1 returning id`, [id, token]);
  await run(`update events set subject_id = $2 where subject_id = $1 returning id`, [id, token]);
  await run(
    `update events
     set props = replace(replace(props::text, $1::text, $2::text), $3::text, $4::text)::jsonb
     where position($1::text in props::text) > 0 or position($3::text in props::text) > 0
     returning id`,
    [quoted, quotedToken, quotedSeed, quotedSeedToken],
  );
  // The "once" key is also copied into props as a delimited string (session:user:profile), not a whole value.
  await run(
    `update events
     set props = jsonb_set(props, '{dedupe_key}', to_jsonb(
       regexp_replace(regexp_replace(props->>'dedupe_key', $2::text, '\\1' || $3::text || '\\2', 'g'), $4::text, '\\1seed-' || $3::text || '\\2', 'g')))
     where props ? 'dedupe_key' and position($1::text in props->>'dedupe_key') > 0
     returning id`,
    [id, key(id), token, key(`seed-${id}`)],
  );
  await run(
    `update events
     set dedupe_key = regexp_replace(regexp_replace(dedupe_key, $2::text, '\\1' || $3::text || '\\2', 'g'), $4::text, '\\1seed-' || $3::text || '\\2', 'g')
     where dedupe_key is not null and position($1::text in dedupe_key) > 0
     returning id`,
    [id, key(id), token, key(`seed-${id}`)],
  );
  return changed.size;
}

// ------------------------------------------------------------ account deletion

export type DeleteResult =
  | { ok: true; token: string; counts: Record<string, number> }
  | { ok: false; error: "not_found" };

function withoutAuthor(context: unknown, id: string, token: string, removeNote: boolean): unknown {
  // `context` is the JSON written by fileReport: { note, level, messages: [{ sender_id, body }] }.
  if (typeof context !== "string") return context;
  let parsed: { note?: unknown; messages?: unknown } & Record<string, unknown>;
  try {
    parsed = JSON.parse(context);
  } catch {
    return context.split(id).join(token);
  }
  if (removeNote) parsed.note = "";
  if (Array.isArray(parsed.messages)) {
    parsed.messages = parsed.messages.filter((m) => !(m && typeof m === "object" && (m as { sender_id?: unknown }).sender_id === id));
  }
  return JSON.stringify(parsed).split(JSON.stringify(id)).join(JSON.stringify(token));
}

/**
 * Deletes a person. One transaction: if any step fails, nothing changes.
 *
 * Gone: login and sessions, profile, photos, their messages, interests in both directions, passes,
 * blocks, token account, notices, and their words in reports and flags.
 * Kept for the other person: their own messages in a shared conversation (the match is ended and
 * its messages follow the 30 day rule), reports and flags made by or about the person with the id
 * replaced by the token (copied text follows the 90 day rule), and the agreement record, also
 * under the token.
 * Interests other people sent to this person that were still open are expired with the refund expiry
 * gives, because they can never be answered. Nothing else is refunded.
 */
export async function deleteAccount(db: Db, userId: string, now = new Date()): Promise<DeleteResult> {
  return db.transaction(async (tx) => {
    const exists = await tx.query(
      `select 1 from profiles where user_id = $1 union all select 1 from "user" where id = $1 limit 1`,
      [userId],
    );
    if (exists.length === 0) return { ok: false as const, error: "not_found" as const };

    const token = erasedToken();
    const counts: Record<string, number> = {};
    const email = String((await tx.query(`select email from "user" where id = $1`, [userId]))[0]?.email ?? "");

    // 1. Open interests others sent to this person: expire them with the usual refund.
    const open = await tx.query(
      `update interests i set status = 'expired', updated_at = now()
       where i.recipient_id = $1 and i.status = 'pending'
         and exists (select 1 from token_accounts t where t.user_id = i.sender_id)
       returning i.id, i.sender_id, i.recipient_id, i.level, i.cost, i.created_at`,
      [userId],
    );
    for (const row of open) {
      const cost = num(row.cost);
      const refunded = await tx.query(`update token_accounts set balance = balance + $2 where user_id = $1 returning balance`, [String(row.sender_id), cost]);
      const after = num(refunded[0]?.balance);
      const synthetic = isSyntheticInterestId(row.id) ? { synthetic: true } : {};
      const daysAlive = Math.max(0, Math.round((now.getTime() - new Date(String(row.created_at)).getTime()) / DAY_MS));
      await record(tx.query, "interest_expired", { interest_id: row.id, user_id: row.sender_id, profile_id: row.recipient_id, level: row.level, days_alive: daysAlive, reason: "recipient_erased", ...synthetic });
      await record(tx.query, "tokens_refunded", { user_id: row.sender_id, interest_id: row.id, profile_id: row.recipient_id, level: row.level, amount_refunded: cost, balance_before: after - cost, balance_after: after, reason: "recipient_erased", ...synthetic });
    }
    counts.interests_refunded = open.length;

    // 2. Their words in other people's reports and flags, and the flags about their messages.
    const mine = await tx.query(`select id from messages where sender_id = $1`, [userId]);
    counts.message_flags_about_them = (await tx.query(`delete from message_flags where sender_id = $1 or message_id = any($2::text[]) returning id`, [userId, mine.map((m) => String(m.id))])).length;
    await tx.query(`update message_flags set reporter_id = $2 where reporter_id = $1`, [userId, token]);
    counts.messages = (await tx.query(`delete from messages where sender_id = $1 returning id`, [userId])).length;

    // 3. Reports made by or about them: keep the row, take out what they wrote, replace the id.
    const reports = await tx.query(`select id, reporter_id, context from reports where reporter_id = $1 or reported_id = $1`, [userId]);
    for (const r of reports) {
      const context = withoutAuthor(r.context, userId, token, String(r.reporter_id) === userId);
      await tx.query(
        `update reports set reporter_id = case when reporter_id = $1 then $2 else reporter_id end,
                            reported_id = case when reported_id = $1 then $2 else reported_id end,
                            context = $3 where id = $4`,
        [userId, token, context, r.id],
      );
    }
    counts.reports_kept_under_token = reports.length;

    // 4. Matches: kept as ended rows under the token so the other person's messages follow the 30 day rule.
    counts.matches_ended = (
      await tx.query(
        `update matches set
           user_a_id = case when user_a_id = $1 then $2 else user_a_id end,
           user_b_id = case when user_b_id = $1 then $2 else user_b_id end,
           active = false, ended_at = coalesce(ended_at, now())
         where user_a_id = $1 or user_b_id = $1 returning id`,
        [userId, token],
      )
    ).length;

    // 5. Everything else of theirs.
    counts.interests = (await tx.query(`delete from interests where sender_id = $1 or recipient_id = $1 returning id`, [userId])).length;
    counts.passes = (await tx.query(`delete from passes where user_id = $1 or passed_id = $1 returning user_id`, [userId])).length;
    counts.blocks = (await tx.query(`delete from blocks where blocker_id = $1 or blocked_id = $1 returning blocker_id`, [userId])).length;
    counts.photos = (await tx.query(`delete from photo_files where owner_id = $1 returning id`, [userId])).length;
    await tx.query(`delete from seen_notices where user_id = $1`, [userId]);
    await tx.query(`delete from token_accounts where user_id = $1`, [userId]);
    await tx.query(`update consents set user_id = $2 where user_id = $1`, [userId, token]);
    counts.profiles = (await tx.query(`delete from profiles where user_id = $1 returning user_id`, [userId])).length;

    // 6. Login: the account row (sessions and linked accounts go with it) and any email-link tokens.
    counts.auth_users = (await tx.query(`delete from "user" where id = $1 returning id`, [userId])).length;
    if (email) await tx.query(`delete from verification where position($1::text in identifier) > 0`, [email]);

    // 7. The event log keeps its counts and loses the identity (this includes the events written above).
    counts.events_anonymised = await eraseInEvents(tx, userId, token);

    // The record of the erasure names only the token, never the person.
    await record(tx.query, "account_erased", { erased_token: token, counts });
    return { ok: true as const, token, counts };
  });
}

// ------------------------------------------------------------------ daily purge

export type PurgeResult = {
  messages_deleted: number;
  flags_deleted: number;
  report_text_purged: number;
  matches_deleted: number;
  sessions_deleted: number;
  login_tokens_deleted: number;
};

/**
 * The daily clean-up (run from the same cron as expiry). Safe to repeat. A report or flag with
 * `hold = true` is kept until the owner clears it. A message with a flag on it is kept until the
 * flag goes, so evidence is not lost half-way.
 */
export async function runRetentionPurge(db: Db, now = new Date()): Promise<PurgeResult> {
  const messageCutoff = new Date(now.getTime() - days(MESSAGE_DAYS_AFTER_MATCH_ENDS)).toISOString();
  const reportCutoff = new Date(now.getTime() - days(REPORT_TEXT_DAYS)).toISOString();

  return db.transaction(async (tx) => {
    const flags = await tx.query(`delete from message_flags where hold = false and created_at < $1 returning id`, [reportCutoff]);

    let reportsPurged = 0;
    const due = await tx.query(`select id, context from reports where hold = false and created_at < $1 and context is not null`, [reportCutoff]);
    for (const r of due) {
      let level: unknown = null;
      try {
        const parsed = JSON.parse(String(r.context));
        if (parsed && parsed.purged === true) continue;
        level = parsed?.level ?? null;
      } catch {
        // Not our JSON: treat any text as copied content and clear it.
      }
      await tx.query(`update reports set context = $2 where id = $1`, [r.id, JSON.stringify({ level, purged: true })]);
      reportsPurged += 1;
    }

    const messages = await tx.query(
      `delete from messages m
       where m.match_id in (select id from matches where active = false and ended_at < $1)
         and not exists (select 1 from message_flags f where f.message_id = m.id)
       returning m.id`,
      [messageCutoff],
    );
    const matches = await tx.query(
      `delete from matches m
       where m.active = false and m.ended_at < $1
         and (m.user_a_id like 'erased-%' or m.user_b_id like 'erased-%')
         and not exists (select 1 from messages x where x.match_id = m.id)
         and not exists (select 1 from message_flags f where f.match_id = m.id)
       returning m.id`,
      [messageCutoff],
    );
    const sessions = await tx.query(`delete from "session" where "expiresAt" < $1::timestamptz returning id`, [now.toISOString()]);
    const tokens = await tx.query(`delete from verification where "expiresAt" < $1::timestamptz returning id`, [now.toISOString()]);

    const result: PurgeResult = {
      messages_deleted: messages.length,
      flags_deleted: flags.length,
      report_text_purged: reportsPurged,
      matches_deleted: matches.length,
      sessions_deleted: sessions.length,
      login_tokens_deleted: tokens.length,
    };
    await record(tx.query, "retention_purge", { ...result });
    return result;
  });
}

// --------------------------------------------------------------- end of the beta

/** Every real person known to the app or the event log. Demo and sample accounts are not people. */
async function realPeople(db: Db): Promise<string[]> {
  const rows = await db.query(
    `select user_id as id from profiles where is_sample = false
     union select id from "user"
     union select user_id from events where account_type = 'real' and user_id is not null
     union select subject_id from events where account_type = 'real' and subject_id is not null`,
  );
  return rows.map((r) => String(r.id)).filter((id) => !id.startsWith("demo-") && !id.startsWith("sample-") && !id.startsWith(ERASED_PREFIX));
}

/**
 * End of the beta, step one: every person's id in the event log becomes an irreversible token
 * (one token per person, so counts, funnels and the tester count are unchanged). Accounts and
 * conversations are not touched. Export the dashboard figures first; this cannot be undone.
 */
export async function anonymiseAllEvents(db: Db): Promise<{ people: number; events_changed: number }> {
  const people = await realPeople(db);
  let events = 0;
  for (const id of people) {
    events += await db.transaction((tx) => eraseInEvents(tx, id, erasedToken()));
  }
  await db.transaction((tx) => record(tx.query, "events_anonymised", { people: people.length, events_changed: events }));
  return { people: people.length, events_changed: events };
}

/** End of the beta, step two (optional): delete every tester's account, one transaction each. */
export async function deleteAllTesterAccounts(db: Db, now = new Date()): Promise<{ deleted: number }> {
  const rows = await db.query(`select user_id as id from profiles where is_sample = false order by created_at, user_id`);
  let deleted = 0;
  for (const row of rows) {
    const result = await deleteAccount(db, String(row.id), now);
    if (result.ok) deleted += 1;
  }
  return { deleted };
}
