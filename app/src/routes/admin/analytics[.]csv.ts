import { createFileRoute } from "@tanstack/react-router";

// Demo Stage D2: raw events as CSV. Owner-only, checked on the server.
export const Route = createFileRoute("/admin/analytics.csv")({
  server: {
    handlers: {
      GET: async () => {
        const { requireOwner } = await import("@/lib/auth/verify.server");
        try {
          await requireOwner();
        } catch (err) {
          const status = (err as { status?: number }).status === 403 ? 403 : 401;
          return new Response(status === 403 ? "Forbidden" : "Unauthorized", { status });
        }
        const { getSql } = await import("@/lib/db");
        const { eventsCsv } = await import("@/lib/intents-dashboard");
        const sql = await getSql();
        const rows = await sql<{ id: string; name: string; user_id: string | null; subject_id: string | null; seq: number | null; session_id: string | null; account_type: string | null; created_at: string; props: Record<string, unknown> }>`
          select id, name, user_id, subject_id, seq, session_id, account_type, created_at, props from events order by seq
        `;
        return new Response(eventsCsv(rows), {
          headers: {
            "content-type": "text/csv; charset=utf-8",
            "content-disposition": `attachment; filename="intents-events-${new Date().toISOString().slice(0, 10)}.csv"`,
            "cache-control": "no-store",
          },
        });
      },
    },
  },
});
