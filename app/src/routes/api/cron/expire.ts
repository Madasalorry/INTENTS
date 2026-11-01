import { createFileRoute } from "@tanstack/react-router";

// Called by Vercel Cron daily. Auth is the CRON_SECRET bearer, not a user. Runs expiry, then the daily retention purge.
export const Route = createFileRoute("/api/cron/expire")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { db } = await import("@/lib/db");
        const { runExpiryJob } = await import("@/lib/intents-cron");
        const sql = await db;
        const result = await runExpiryJob(
          sql,
          request.headers.get("authorization"),
          process.env.CRON_SECRET,
        );
        if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
        // The daily retention clean-up (docs/demo/RETENTION.md) runs after expiry, on the same job and
        // the same secret. If it fails, expiry has already been done and reported; the next run retries.
        const { runRetentionPurge } = await import("@/lib/intents-retention");
        let purge = null;
        let purgeFailed = false;
        try {
          purge = await runRetentionPurge(sql);
        } catch (error) {
          purgeFailed = true;
          console.error("[cron] retention purge failed:", error instanceof Error ? error.message : error);
        }
        return Response.json({
          expired: result.expired,
          refunded_tokens: result.refunded_tokens,
          purge,
          ...(purgeFailed ? { purge_error: "purge_failed" } : {}),
        });
      },
    },
  },
});
