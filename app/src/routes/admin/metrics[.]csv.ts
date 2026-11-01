import { createFileRoute } from "@tanstack/react-router";

// Every figure on the dashboard, one row each, exactly as shown, for the filters in the query
// string. Owner-only, checked on the server.
export const Route = createFileRoute("/admin/metrics.csv")({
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
        const { loadDashboard } = await import("@/lib/dashboard.server");
        const { metricsCsv, parseFilters } = await import("@/lib/intents-metrics");
        const url = new URL(request.url);
        const filters = parseFilters(url.searchParams);
        const dashboard = await loadDashboard(await getSql(), filters);
        // alias=1 leaves out tester ids and names (labels and the filters column).
        return new Response(metricsCsv(dashboard, { alias: url.searchParams.get("alias") === "1" }), {
          headers: {
            "content-type": "text/csv; charset=utf-8",
            "content-disposition": `attachment; filename="intents-metrics-${filters.from}-to-${filters.to}.csv"`,
            "cache-control": "no-store",
          },
        });
      },
    },
  },
});
