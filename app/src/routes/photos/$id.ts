import { createFileRoute } from "@tanstack/react-router";

// Serves photos stored in Postgres (migration 0014). Public but unguessable ids,
// as /uploads files were. Ids never change, so the bytes can be cached for long.
export const Route = createFileRoute("/photos/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { db } = await import("@/lib/db");
        const { loadPhoto } = await import("@/lib/intents-photos");
        const sql = await db;
        const photo = await loadPhoto(sql.query.bind(sql), params.id);
        if (!photo) return new Response("Not found", { status: 404 });
        return new Response(new Uint8Array(photo.bytes), {
          headers: {
            "content-type": photo.mime,
            "cache-control": "public, max-age=31536000, immutable",
            "x-content-type-options": "nosniff",
          },
        });
      },
    },
  },
});
