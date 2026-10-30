import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import { dashboardFromEvents, type DashboardEvent } from "@/lib/intents-dashboard";

/**
 * Demo Stage D2: figures for /admin/analytics. Owner-only (`requireOwner`),
 * checked on the server. Counts every event; demo-* profiles never create events
 * on their own, so the figures reflect the owner's testing.
 */
export const getDashboard = createServerFn({ method: "GET" }).handler(async () => {
  const { requireOwner } = await import("@/lib/auth/verify.server");
  const { assertSameSiteRequest } = await import("@/lib/auth/isolation.server");
  assertSameSiteRequest();
  const ownerId = await requireOwner();
  const sql = await getSql();
  const events = await sql<DashboardEvent>`select name, user_id, created_at, props from events order by created_at`;
  const total = await sql<{ n: number }>`
    select count(*)::int as n from profiles
    where user_id <> ${ownerId} and jsonb_array_length(coalesce(photos, '[]'::jsonb)) >= 1
  `;
  return dashboardFromEvents(events, Number(total[0]?.n ?? 0));
});
