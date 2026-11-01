import { createFileRoute } from "@tanstack/react-router";

// Raw events as CSV, for the date, tester, test-data and demo-version filters in the query string.
// Owner-only, checked on the server.
export const Route = createFileRoute("/admin/analytics.csv")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { requireOwner } = await import("@/lib/auth/verify.server");
        try {
          await requireOwner();
        } catch (err) {
          const status = (err as { status?: number }).status === 403 ? 403 : 401;
          return new Response(status === 403 ? "Forbidden" : "Unauthorized", { status });
        }
        const { getSql } = await import("@/lib/db");
        const { loadEvents, loadSeeds } = await import("@/lib/dashboard.server");
        const { eventsCsv } = await import("@/lib/intents-dashboard");
        const { eventsInFilters, parseFilters } = await import("@/lib/intents-metrics");
        const sql = await getSql();
        const filters = parseFilters(new URL(request.url).searchParams);
        const [{ events }, seeds] = await Promise.all([loadEvents(sql, filters), loadSeeds(sql)]);
        return new Response(eventsCsv(eventsInFilters(events, filters, seeds)), {
          headers: {
            "content-type": "text/csv; charset=utf-8",
            "content-disposition": `attachment; filename="intents-events-${filters.from}-to-${filters.to}.csv"`,
            "cache-control": "no-store",
          },
        });
      },
    },
  },
});
