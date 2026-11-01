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
        const { aliasEventRow, aliasMap } = await import("@/lib/intents-alias");
        const sql = await getSql();
        const url = new URL(request.url);
        const filters = parseFilters(url.searchParams);
        const [{ events }, seeds] = await Promise.all([loadEvents(sql, filters), loadSeeds(sql)]);
        let rows = eventsInFilters(events, filters, seeds);
        // alias=1: "Tester n" instead of each tester's id, so the file can be shared or kept.
        if (url.searchParams.get("alias") === "1") {
          const people = await sql.query<{ id: string }>(`select user_id as id from profiles where is_sample = false order by created_at, user_id`);
          const map = aliasMap(people.map((p, i) => ({ id: p.id, alias: `Tester ${i + 1}` })));
          rows = rows.map((row) => aliasEventRow(row, map));
        }
        return new Response(eventsCsv(rows), {
          headers: {
            "content-type": "text/csv; charset=utf-8",
            "content-disposition": `attachment; filename="intents-events-${filters.from}-to-${filters.to}${url.searchParams.get("alias") === "1" ? "-aliases" : ""}.csv"`,
            "cache-control": "no-store",
          },
        });
      },
    },
  },
});
