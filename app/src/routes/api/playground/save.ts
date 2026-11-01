import { createFileRoute } from "@tanstack/react-router";

/**
 * Playground "Save to GitHub" (owner only). The playground page is public and mock-only; this
 * route is not. It checks the owner on the server, validates the design, then opens a pull
 * request that adds the design as a JSON file. It never writes to the base branch and never
 * changes the live app. The token (GITHUB_DESIGN_TOKEN) lives only in the host's environment.
 */
const json = (body: Record<string, unknown>, status: number) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

export const Route = createFileRoute("/api/playground/save")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Same-origin only: a cookie-authenticated POST from another site is refused.
        const origin = request.headers.get("origin");
        if (origin && origin !== new URL(request.url).origin) {
          return json({ error: "bad_origin", message: "Request refused." }, 403);
        }

        const { requireOwner } = await import("@/lib/auth/verify.server");
        try {
          await requireOwner();
        } catch (err) {
          const forbidden = (err as { status?: number }).status === 403;
          return json(
            {
              error: forbidden ? "forbidden" : "unauthorized",
              message: forbidden
                ? "Only the owner can save to GitHub."
                : "Sign in as the owner to save to GitHub.",
            },
            forbidden ? 403 : 401,
          );
        }

        const { githubConfigFrom, saveDesignPr, slugifyName, MAX_BODY_CHARS } =
          await import("@/lib/playground/github-save");
        const config = githubConfigFrom({
          token: process.env.GITHUB_DESIGN_TOKEN,
          repo: process.env.GITHUB_DESIGN_REPO,
          base: process.env.GITHUB_DESIGN_BASE,
        });
        if (!config) {
          return json(
            {
              error: "not_configured",
              message:
                "Saving to GitHub is not set up. Add GITHUB_DESIGN_TOKEN and GITHUB_DESIGN_REPO in the host's environment settings.",
            },
            503,
          );
        }

        const text = await request.text();
        if (text.length > MAX_BODY_CHARS) {
          return json(
            {
              error: "too_large",
              message:
                "That design is too large to save (usually a big background image). Remove the image or use Download instead.",
            },
            413,
          );
        }
        let body: unknown;
        try {
          body = JSON.parse(text);
        } catch {
          return json({ error: "invalid_body", message: "The request was not valid JSON." }, 400);
        }
        const { name, design } = (body ?? {}) as { name?: unknown; design?: unknown };
        const slug = typeof name === "string" ? slugifyName(name) : null;
        if (!slug) {
          return json(
            {
              error: "invalid_name",
              message: "Give the design a name of at least two letters or numbers.",
            },
            400,
          );
        }

        // The same check the Import tab uses: schema, unknown or unsafe tokens dropped.
        const { parseImport, exportRootCss, exportThemeCss } =
          await import("@/lib/playground/export");
        const parsed = parseImport(JSON.stringify(design ?? null));
        if (!parsed.ok) return json({ error: "invalid_design", message: parsed.message }, 400);

        const result = await saveDesignPr(
          fetch,
          config,
          slug,
          parsed.state,
          `/* Playground design "${slug}". Same values as the JSON file. */\n\n${exportThemeCss(parsed.state)}\n${exportRootCss(parsed.state)}`,
        );
        if (!result.ok) {
          return json({ error: result.error, message: result.message }, result.status);
        }
        return json(
          {
            ok: true,
            pr_url: result.prUrl,
            branch: result.branch,
            path: result.path,
            css_path: result.cssPath,
          },
          201,
        );
      },
    },
  },
});
