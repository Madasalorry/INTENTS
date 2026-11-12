import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";

/**
 * Design Playground only: owner-only access to /playground and the publish / revert actions. The
 * owner is checked on the server every time (`requireOwner`); nothing here takes a user id from the
 * client. `getPublishedDesign` is public read-only (the live app will use it to apply the design).
 */
async function owner(): Promise<string> {
  const { requireOwner } = await import("@/lib/auth/verify.server");
  const { assertSameSiteRequest } = await import("@/lib/auth/isolation.server");
  assertSameSiteRequest();
  return requireOwner();
}

/** Check a design with the Import rules; returns the cleaned state or a plain message. */
async function checkDesign(input: unknown) {
  const { MAX_DESIGN_CHARS } = await import("@/lib/playground-publish");
  const { parseImport } = await import("@/lib/playground/export");
  const text = JSON.stringify(input ?? null);
  if (text.length > MAX_DESIGN_CHARS) {
    return {
      ok: false as const,
      message: "That design is too large to publish. Remove a big background image.",
    };
  }
  const result = parseImport(text);
  return result.ok
    ? { ok: true as const, state: result.state }
    : { ok: false as const, message: result.message };
}

/** Throws unless the caller is the owner. The /playground page calls this before it shows. */
export const playgroundAccess = createServerFn({ method: "GET" }).handler(async () => {
  await owner();
  return { ok: true as const };
});

/** The design the owner published, or null for the built-in design. */
export const getPublishedDesign = createServerFn({ method: "GET" }).handler(async () => {
  const { loadPublished } = await import("@/lib/playground-publish");
  const sql = await getSql();
  const published = await loadPublished(sql.query.bind(sql));
  if (!published || !published.design) return null;
  // Sent as text so it crosses the server boundary unchanged; the live app parses and re-checks it.
  return {
    version: published.version,
    publishedAt: published.publishedAt,
    designJson: JSON.stringify(published.design),
  };
});

export const publishDesign = createServerFn({ method: "POST" })
  .validator((input: { design: unknown }) => input)
  .handler(async ({ data }) => {
    const ownerId = await owner();
    const { insertPublished } = await import("@/lib/playground-publish");
    const checked = await checkDesign(data.design);
    if (!checked.ok) return { ok: false as const, message: checked.message };
    const sql = await getSql();
    const version = await insertPublished(sql.query.bind(sql), checked.state, ownerId);
    return { ok: true as const, version };
  });

export const revertDesign = createServerFn({ method: "POST" }).handler(async () => {
  const ownerId = await owner();
  const { insertPublished } = await import("@/lib/playground-publish");
  const sql = await getSql();
  const version = await insertPublished(sql.query.bind(sql), null, ownerId);
  return { ok: true as const, version };
});
