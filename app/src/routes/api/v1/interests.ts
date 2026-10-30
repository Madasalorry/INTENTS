import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

// senderId is not a field. A client-sent sender is rejected, not trusted.
const interestBody = z
  .object({
    recipient_id: z.string().min(1),
    level: z.enum(["standard", "high", "strong"]),
  })
  .strict();

export const Route = createFileRoute("/api/v1/interests")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { db } = await import("@/lib/db");
        const { allocateInterest } = await import("@/lib/intents-allocate");
        const { requireUserId } = await import("@/lib/auth/verify.server");
        const header = request.headers.get("authorization");
        const bearer = header?.toLowerCase().startsWith("bearer ") ? header.slice(7) : undefined;
        let userId: string;
        try {
          userId = await requireUserId(bearer);
        } catch (err) {
          if ((err as { status?: number }).status === 403) {
            return Response.json({ error: "forbidden" }, { status: 403 });
          }
          return Response.json({ error: "unauthorized" }, { status: 401 });
        }
        const parsed = interestBody.safeParse(await request.json().catch(() => null));
        if (!parsed.success) {
          return Response.json({ error: "invalid_body" }, { status: 400 });
        }
        const sql = await db;
        const result = await allocateInterest(
          sql,
          userId,
          parsed.data.recipient_id,
          parsed.data.level,
        );
        if (!result.ok) return Response.json({ error: result.error }, { status: result.code });
        return Response.json(
          {
            interest_id: result.interest_id,
            recipient_id: result.recipient_id,
            level: result.level,
            cost: result.cost,
            balance_after: result.balance_after,
            daily_spend_after: result.daily_spend_after,
            expires_at: result.expires_at,
          },
          { status: 201 },
        );
      },
    },
  },
});