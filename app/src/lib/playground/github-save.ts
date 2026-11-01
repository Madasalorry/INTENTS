/**
 * Saving a playground design to GitHub as a pull request (server side, owner only).
 *
 * Pure on purpose (no imports, `fetch` is passed in), so node's test runner can load it. The
 * route (`src/routes/api/playground/save.ts`) checks the owner, validates the design with the
 * playground schema, then calls `saveDesignPr`. This file never reads the environment and never
 * puts the token in a message.
 *
 * Safety: the commit goes to a NEW branch and a pull request, never to the base branch. An
 * existing design file is never overwritten. The design is not applied to the live app.
 */

export const DESIGN_DIR = "app/docs/playground/designs";
/** Largest request body accepted, in characters. A design with a big data-URL background can be MBs. */
export const MAX_BODY_CHARS = 3_000_000;

export type GithubConfig = {
  token: string;
  /** "owner/repo" */
  repo: string;
  /** The branch the pull request targets. */
  base: string;
};

/** Read the config from environment values. Null when the token or repo is missing or malformed. */
export function githubConfigFrom(env: {
  token?: string;
  repo?: string;
  base?: string;
}): GithubConfig | null {
  const token = env.token?.trim() ?? "";
  const repo = env.repo?.trim() ?? "";
  const base = env.base?.trim() || "main";
  if (!token || !/^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(repo)) return null;
  if (!/^[A-Za-z0-9._/-]{1,100}$/.test(base) || base.includes("..")) return null;
  return { token, repo, base };
}

/** "Midnight 2026-11-01!" becomes "midnight-2026-11-01". Null when nothing usable is left. */
export function slugifyName(name: string): string | null {
  const slug = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
  return slug.length >= 2 ? slug : null;
}

/** A default name to offer in the dialog, e.g. "design-2026-11-01". */
export function defaultDesignName(now: Date): string {
  return `design-${now.toISOString().slice(0, 10)}`;
}

export function designPath(slug: string): string {
  return `${DESIGN_DIR}/${slug}.json`;
}

export function cssPath(slug: string): string {
  return `${DESIGN_DIR}/${slug}.css`;
}

/** The file text: pretty JSON with a trailing newline, like the saved designs already in the repo. */
export function designFileText(design: unknown): string {
  return `${JSON.stringify(design, null, 2)}\n`;
}

/** A unique branch name, e.g. "playground/midnight-20261101-142530". */
export function branchName(slug: string, now: Date): string {
  const stamp = now.toISOString().replace(/\D/g, "").slice(0, 14);
  return `playground/${slug}-${stamp.slice(0, 8)}-${stamp.slice(8)}`;
}

export function prTitle(slug: string): string {
  return `Playground design: ${slug}`;
}

export function prBody(slug: string): string {
  return [
    `Adds the saved playground design \`${slug}\`: \`${designPath(slug)}\` (the full design, importable in the playground) and \`${cssPath(slug)}\` (the \`@theme\` and \`:root\` CSS).`,
    "",
    'Sent from the playground\'s "Save to GitHub" button (owner only).',
    "",
    "- This only adds a JSON file and a CSS file. It does **not** change the live app.",
    "- To use it in the live app, the owner decides separately: import the file in the playground, or apply it to `styles.css`, `tokens.ts`, `live-design.ts` and `modules.ts` (see `docs/playground/CONTRACT.md`).",
  ].join("\n");
}

export type SaveResult =
  | { ok: true; prUrl: string; branch: string; path: string; cssPath: string }
  | { ok: false; status: number; error: string; message: string };

type FetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string },
) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;

const fail = (status: number, error: string, message: string): SaveResult => ({
  ok: false,
  status,
  error,
  message,
});

/**
 * Create the branch, commit the JSON and CSS files, open the PR. `fetchFn` is `fetch` in the route and a
 * fake in tests. Every GitHub failure becomes a plain message; the token never appears in one.
 */
export async function saveDesignPr(
  fetchFn: FetchLike,
  config: GithubConfig,
  slug: string,
  design: unknown,
  css: string,
  now: Date = new Date(),
): Promise<SaveResult> {
  const api = (path: string) => `https://api.github.com/repos/${config.repo}${path}`;
  const headers = {
    authorization: `Bearer ${config.token}`,
    accept: "application/vnd.github+json",
    "x-github-api-version": "2022-11-28",
    "content-type": "application/json",
    "user-agent": "intents-playground-save",
  };
  const call = async (method: string, path: string, body?: unknown) => {
    const res = await fetchFn(api(path), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    let data: unknown = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    return { ok: res.ok, status: res.status, data: data as Record<string, unknown> | null };
  };
  const denied = (status: number) =>
    status === 401 || status === 403 || status === 404
      ? fail(
          502,
          "github_denied",
          "GitHub refused the request. Check that the token is valid, has not expired, and is limited to this repository with Contents and Pull requests set to read and write.",
        )
      : fail(502, "github_error", `GitHub returned an error (${status}). Try again in a minute.`);

  const files = [
    { path: designPath(slug), text: designFileText(design) },
    { path: cssPath(slug), text: css.endsWith("\n") ? css : `${css}\n` },
  ];
  const path = files[0].path;
  const baseRef = encodeURIComponent(config.base);

  try {
    // 1. Never overwrite a file that is already on the base branch.
    for (const file of files) {
      const existing = await call("GET", `/contents/${file.path}?ref=${baseRef}`);
      if (existing.status === 200)
        return fail(
          409,
          "name_taken",
          `A design called "${slug}" is already saved. Choose another name.`,
        );
      if (existing.status !== 404) return denied(existing.status);
    }

    // 2. The base branch tip.
    const ref = await call("GET", `/git/ref/heads/${baseRef}`);
    const sha = (ref.data?.object as { sha?: unknown } | undefined)?.sha;
    if (!ref.ok || typeof sha !== "string") return denied(ref.status);

    // 3. A new branch.
    const branch = branchName(slug, now);
    const created = await call("POST", "/git/refs", { ref: `refs/heads/${branch}`, sha });
    if (!created.ok) return denied(created.status);

    // 4. The files, committed to that branch only (one commit each).
    for (const file of files) {
      const put = await call("PUT", `/contents/${file.path}`, {
        message: `Playground design: ${slug} (${file.path.split(".").pop()})`,
        content: Buffer.from(file.text, "utf8").toString("base64"),
        branch,
      });
      if (!put.ok) {
        await call("DELETE", `/git/refs/heads/${branch}`).catch(() => undefined);
        return denied(put.status);
      }
    }

    // 5. The pull request.
    const pr = await call("POST", "/pulls", {
      title: prTitle(slug),
      head: branch,
      base: config.base,
      body: prBody(slug),
    });
    const url = pr.data?.html_url;
    if (!pr.ok || typeof url !== "string") {
      return fail(
        502,
        "pr_failed",
        `The design was saved on branch ${branch} but the pull request could not be opened. Open one from that branch on GitHub.`,
      );
    }
    return { ok: true, prUrl: url, branch, path, cssPath: cssPath(slug) };
  } catch {
    return fail(502, "network", "Could not reach GitHub. Try again in a minute.");
  }
}
