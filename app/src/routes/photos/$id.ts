import { createFileRoute } from "@tanstack/react-router";

// Serves photos stored in Postgres (migration 0014). Public but unguessable ids,
// as /uploads files were. Ids never change, so the bytes can be cached for long.
// With DEMO_MODE=true (F-18) only a signed-in allowlisted user gets them, and the
// cache is private.
export const Route = createFileRoute("/photos/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const demo = process.env.DEMO_MODE?.trim() === "true";
        if (demo) {
          const { requireUserId } = await import("@/lib/auth/verify.server");
          try {
            await requireUserId();
          } catch (err) {
            const status = (err as { status?: number }).status === 403 ? 403 : 401;
            return new Response(status === 403 ? "Forbidden" : "Unauthorized", { status });
          }
        }
        const { db } = await import("@/lib/db");
        const { loadPhoto } = await import("@/lib/intents-photos");
        const sql = await db;
        const photo = await loadPhoto(sql.query.bind(sql), params.id);
        if (!photo) return new Response("Not found", { status: 404 });
        return new Response(new Uint8Array(photo.bytes), {
          headers: {
            "content-type": photo.mime,
            "cache-control": demo ? "private, max-age=3600" : "public, max-age=31536000, immutable",
            "x-content-type-options": "nosniff",
          },
        });
      },
    },
  },
});
