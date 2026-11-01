import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import { trackOnce, track } from "@/lib/intents-events";
import { CLIENT_EVENT_NAMES, CLIENT_EVENTS_PER_HOUR, parseClientEvent } from "@/lib/intents-track";

/**
 * First-party client events: dwell on a profile, screen views, errors, sign-out. Signed in only.
 * The name must be on the list and the fields must match exactly (intents-track.ts); anything else
 * is refused. Capped per session per hour. Best effort: it never affects the app.
 */
export const trackClient = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    const parsed = parseClientEvent(input);
    if (!parsed.ok) throw new Error("invalid_event");
    return parsed;
  })
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const { currentSessionId } = await import("@/lib/auth/verify.server");
    const sid = await currentSessionId().catch(() => null);
    const query = sql.query.bind(sql);
    if (sid) {
      const recent = await query(
        `select count(*)::int as n from events
         where session_id = $1 and name = any($2::text[]) and created_at > now() - interval '1 hour'`,
        [sid, CLIENT_EVENT_NAMES],
      );
      if (Number(recent[0]?.n ?? 0) >= CLIENT_EVENTS_PER_HOUR) return { ok: false as const };
    }
    const props = { ...data.props, user_id: context.userId, ...(sid ? { session_id: sid } : {}), source: "client" };
    if (data.name === "session_context") {
      await trackOnce(query, data.name, `session_context:${sid ?? "none"}:${context.userId}`, props);
    } else {
      await track(query, data.name, props);
    }
    return { ok: true as const };
  });
