/**
 * Read-only integrity checks over the token, interest, match and event records. Each check looks
 * for a state that should be impossible if every operation is all-or-nothing, and returns the
 * offending ids. An empty result means the records agree with each other.
 *
 * Used by the tests as an oracle after every scenario, and available for the owner dashboard's
 * data-quality warnings. It never writes and changes no rule.
 */

type Row = Record<string, unknown>;
type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

export type IntegrityProblem = { check: string; count: number; ids: string[] };

// The interest every new user is given from sample-sam (id `seed-…`) costs nobody anything, so it
// has no spend record. Everything else must.
const NOT_SEEDED = `i.id not like 'seed-%'`;

const CHECKS: { check: string; sql: string }[] = [
  {
    // Balance and spend stay inside their limits.
    check: "token_account_out_of_range",
    sql: `select user_id as id from token_accounts where balance < 0 or daily_spend < 0 or daily_spend > 10`,
  },
  {
    // Every interest was paid for once, with the same cost.
    check: "interest_without_exactly_one_spend_record",
    sql: `select i.id from interests i
          where ${NOT_SEEDED}
            and (select count(*) from events e
                 where e.name = 'tokens_spent' and e.props->>'interest_id' = i.id
                   and (e.props->>'cost')::int = i.cost) <> 1`,
  },
  {
    // Every send was recorded as a send, once.
    check: "interest_without_exactly_one_sent_event",
    sql: `select i.id from interests i
          where ${NOT_SEEDED}
            and (select count(*) from events e where e.name = 'interest_sent' and e.props->>'interest_id' = i.id) <> 1`,
  },
  {
    // An expired interest was refunded exactly once.
    check: "expired_without_exactly_one_refund",
    sql: `select i.id from interests i
          where i.status = 'expired'
            and (select count(*) from events e where e.name = 'tokens_refunded' and e.props->>'interest_id' = i.id) <> 1`,
  },
  {
    // A refund exists only for an expired interest.
    check: "refund_for_interest_that_is_not_expired",
    // The interest row may be gone (a demo reset or an erased account removes rows, never events):
    // only a row that still exists in another state is a problem.
    sql: `select e.props->>'interest_id' as id from events e
          where e.name = 'tokens_refunded'
            and exists (select 1 from interests i where i.id = e.props->>'interest_id' and i.status <> 'expired')`,
  },
  {
    // The half-finished reply: both people have a pending interest to the other and there is no match.
    check: "pending_in_both_directions",
    sql: `select a.id from interests a join interests b
            on a.sender_id = b.recipient_id and a.recipient_id = b.sender_id
          where a.status = 'pending' and b.status = 'pending' and a.id < b.id`,
  },
  {
    // A matched interest has a match for its pair.
    check: "matched_interest_without_match",
    sql: `select i.id from interests i
          where i.status = 'matched'
            and not exists (select 1 from matches m
                            where (m.user_a_id = i.sender_id and m.user_b_id = i.recipient_id)
                               or (m.user_a_id = i.recipient_id and m.user_b_id = i.sender_id))`,
  },
  {
    // A match comes from an interest each way.
    check: "match_without_interest_each_way",
    // An erased account's interests are deleted and its match keeps only an `erased-…` token.
    // FREE_RSVP: a free accept has only the sender's interest, so a match whose `match_created`
    // event is marked `free_rsvp` is checked for the sender's interest only.
    sql: `select m.id from matches m
          where m.user_a_id not like 'erased-%' and m.user_b_id not like 'erased-%'
            and not exists (select 1 from events e where e.name = 'match_created' and e.props->>'match_id' = m.id
                              and e.props->>'free_rsvp' = 'true'
                              and exists (select 1 from interests i where i.sender_id = m.user_a_id and i.recipient_id = m.user_b_id
                                            and i.status in ('matched', 'unmatched')))
            and (not exists (select 1 from interests i where i.sender_id = m.user_a_id and i.recipient_id = m.user_b_id
                               and i.status in ('matched', 'unmatched'))
              or not exists (select 1 from interests i where i.sender_id = m.user_b_id and i.recipient_id = m.user_a_id
                               and i.status in ('matched', 'unmatched')))`,
  },
  {
    // A match was recorded as created, once.
    check: "match_without_exactly_one_created_event",
    sql: `select m.id from matches m
          where (select count(*) from events e where e.name = 'match_created' and e.props->>'match_id' = m.id) <> 1`,
  },
];

export async function integrityProblems(query: Query): Promise<IntegrityProblem[]> {
  const problems: IntegrityProblem[] = [];
  for (const { check, sql } of CHECKS) {
    const rows = await query(sql);
    if (rows.length > 0) problems.push({ check, count: rows.length, ids: rows.slice(0, 20).map((row) => String(row.id)) });
  }
  return problems;
}

export const INTEGRITY_CHECKS = CHECKS.map((entry) => entry.check);
