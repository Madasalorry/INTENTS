/**
 * First-party client events (docs/demo/MEASUREMENT_SPEC.md). The browser may record only these,
 * with exactly these fields: a name from the list and strictly typed values (ids, small numbers and
 * fixed choices). Anything else is refused. No free text, so nothing personal can arrive this way.
 * Pure: the server function in track.functions.ts applies it.
 */
import { z } from "zod";
import { MAX_LIST_POSITION } from "./intents-events.ts";

// Same shape check as `profileId` in intents.functions.ts (profile ids are not UUIDs).
const profileId = z.string().regex(/^[\x21-\x7e]{1,128}$/);
const screen = z.enum(["onboarding", "discover", "inbox", "chat", "you"]);
const list = z.enum(["discover", "inbox"]);

export const EXIT_REASONS = ["interest", "reciprocate", "pass", "dismiss", "next", "previous", "back", "tab", "other"] as const;
export type ExitReason = (typeof EXIT_REASONS)[number];

/** Longest dwell kept: 30 minutes. Longer means the page was left open. */
export const MAX_DWELL_MS = 30 * 60 * 1000;

const schemas = {
  screen_viewed: z.object({ screen }).strict(),
  profile_exit: z
    .object({
      profile_id: profileId,
      dwell_ms: z.number().int().min(0).max(MAX_DWELL_MS),
      exit: z.enum(EXIT_REASONS),
      position: z.number().int().min(1).max(MAX_LIST_POSITION).optional(),
      list: list.optional(),
      interest_id: z.string().min(1).max(128).optional(),
    })
    .strict(),
  client_error: z.object({ category: z.enum(["network", "unauthorized", "forbidden", "render", "other"]), screen: screen.optional() }).strict(),
  sign_out: z.object({}).strict(),
  session_context: z
    .object({ device: z.enum(["mobile", "tablet", "desktop"]), viewport: z.enum(["narrow", "medium", "wide"]) })
    .strict(),
} as const;

export type ClientEventName = keyof typeof schemas;
export const CLIENT_EVENT_NAMES = Object.keys(schemas) as ClientEventName[];

/** At most this many client events per session per hour; more are dropped. */
export const CLIENT_EVENTS_PER_HOUR = 600;

export function parseClientEvent(input: unknown):
  | { ok: true; name: ClientEventName; props: Record<string, unknown> }
  | { ok: false } {
  const body = input as { name?: unknown; props?: unknown } | null;
  const name = body?.name;
  if (typeof name !== "string" || !(CLIENT_EVENT_NAMES as string[]).includes(name)) return { ok: false };
  const parsed = schemas[name as ClientEventName].safeParse(body?.props ?? {});
  return parsed.success ? { ok: true, name: name as ClientEventName, props: parsed.data as Record<string, unknown> } : { ok: false };
}

/** An error message reduced to a category, so no message text is recorded. */
export function errorCategory(error: unknown): "network" | "unauthorized" | "forbidden" | "render" | "other" {
  const text = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  if (/unauthorized/i.test(text)) return "unauthorized";
  if (/forbidden/i.test(text)) return "forbidden";
  if (/failed to fetch|network|load failed/i.test(text)) return "network";
  return text ? "render" : "other";
}

/** Coarse device class from the window width. The width itself is not recorded. */
export function deviceClass(width: number) {
  return {
    device: width < 768 ? ("mobile" as const) : width < 1024 ? ("tablet" as const) : ("desktop" as const),
    viewport: width < 480 ? ("narrow" as const) : width < 1024 ? ("medium" as const) : ("wide" as const),
  };
}
