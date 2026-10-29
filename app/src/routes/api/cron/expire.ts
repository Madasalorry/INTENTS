import { createFileRoute } from "@tanstack/react-router";

// Called by Vercel Cron (vercel.json "crons"). Auth is the CRON_SECRET bearer, not a user.
export const Route = createFileRoute("/api/cron/expire")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { db } = await import("@/lib/db");
        const { runExpiryJob } = await import("@/lib/intents-cron");
        const sql = await db;
        const result = await runExpiryJob(
          sql.query.bind(sql),
          request.headers.get("authorization"),
          process.env.CRON_SECRET,
        );
        if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
        return Response.json({ expired: result.expired, refunded_tokens: result.refunded_tokens });
      },
    },
  },
});
