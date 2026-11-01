import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import { parseFilters } from "@/lib/intents-metrics";

/**
 * Figures for /admin/analytics. Owner-only (`requireOwner`), checked on the server on every call.
 * The filters arrive as the page's query string and are validated by `parseFilters` (anything
 * invalid falls back to the default). Read-only.
 */
export const getDashboard = createServerFn({ method: "GET" })
  .validator((input: Record<string, string> | undefined) => input ?? {})
  .handler(async ({ data }) => {
    const { requireOwner } = await import("@/lib/auth/verify.server");
    const { assertSameSiteRequest } = await import("@/lib/auth/isolation.server");
    assertSameSiteRequest();
    await requireOwner();
    const { loadDashboard } = await import("@/lib/dashboard.server");
    return loadDashboard(await getSql(), parseFilters(data));
  });
