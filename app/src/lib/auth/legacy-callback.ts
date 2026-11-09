/**
 * better-auth 1.7 moved generic OAuth callbacks from `/api/auth/oauth2/callback/<id>` to the
 * core `/api/auth/callback/<id>`. The Grok broker only accepts the old address
 * (`./preview.ts`), so we keep sending it (`LEGACY_CALLBACK_PREFIX` as each provider's
 * `callbackPath`, see `server.ts`) and forward requests that arrive there to the core handler,
 * query string intact. See `docs/demo/AUTH_1_7_MIGRATION.md`.
 */
export const LEGACY_CALLBACK_PREFIX = "/oauth2/callback/";

const LEGACY = /^\/api\/auth\/oauth2\/callback\/([^/]+)\/?$/;

/** The same request aimed at the core callback, or null when it isn't a legacy callback. */
export function forwardLegacyCallback(request: Request): Request | null {
  const url = new URL(request.url);
  const match = LEGACY.exec(url.pathname);
  if (!match) return null;
  url.pathname = `/api/auth/callback/${match[1]}`;
  return new Request(url, request);
}

/**
 * better-auth 1.7 registers these as social providers with the core callback
 * `/callback/<id>`. Point them back at `/oauth2/callback/<id>`, the only address
 * the broker accepts; `forwardLegacyCallback` (used by `routes/api/auth/$.ts`) forwards it to the core handler.
 */
export function keepLegacyCallback<P extends { init?: (ctx: never) => unknown }>(
  plugin: P,
  providerIds: string[],
): P {
  const ids = new Set(providerIds);
  const init = plugin.init as ((ctx: unknown) => Promise<unknown>) | undefined;
  if (!init) return plugin;
  return {
    ...plugin,
    init: async (ctx: unknown) => {
      const out = (await init(ctx)) as {
        context?: { socialProviders?: { id: string; callbackPath?: string }[] };
      };
      for (const provider of out?.context?.socialProviders ?? []) {
        if (ids.has(provider.id)) provider.callbackPath = `${LEGACY_CALLBACK_PREFIX}${provider.id}`;
      }
      return out;
    },
  };
}
