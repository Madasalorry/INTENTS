// "Save to GitHub" for playground designs: name, config and the pull-request flow, with a fake
// GitHub. Pure code only, so node loads the .ts file directly.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  branchName,
  cssPath,
  defaultDesignName,
  designFileText,
  designPath,
  githubConfigFrom,
  saveDesignPr,
  slugifyName,
} from "../src/lib/playground/github-save.ts";

const CONFIG = { token: "ghp_SECRET_TOKEN_VALUE", repo: "me/intents", base: "main" };
const CSS = "@theme {\n}\n";
const NOW = new Date("2026-11-01T14:25:30Z");

test("slugifyName makes safe file names or null", () => {
  assert.equal(slugifyName("Midnight 2026-11-01!"), "midnight-2026-11-01");
  assert.equal(slugifyName("  Café  Noir "), "cafe-noir");
  assert.equal(slugifyName("../../etc/passwd"), "etc-passwd");
  assert.equal(slugifyName("a/b\\c.json"), "a-b-c-json");
  assert.equal(slugifyName("x"), null);
  assert.equal(slugifyName("!!!"), null);
  assert.equal(slugifyName(""), null);
  assert.ok(slugifyName("a".repeat(200)).length <= 48);
  assert.match(slugifyName("a".repeat(47) + " b"), /^[a-z0-9]+(-[a-z0-9]+)*$/);
});

test("default name, path and branch", () => {
  assert.equal(defaultDesignName(NOW), "design-2026-11-01");
  assert.equal(designPath("midnight"), "app/docs/playground/designs/midnight.json");
  assert.equal(cssPath("midnight"), "app/docs/playground/designs/midnight.css");
  assert.equal(branchName("midnight", NOW), "playground/midnight-20261101-142530");
  assert.ok(designFileText({ a: 1 }).endsWith("}\n"));
});

test("githubConfigFrom needs a token and an owner/repo, and defaults the base to main", () => {
  assert.deepEqual(githubConfigFrom({ token: " t ", repo: "me/intents" }), {
    token: "t",
    repo: "me/intents",
    base: "main",
  });
  assert.equal(githubConfigFrom({ token: "", repo: "me/intents" }), null);
  assert.equal(githubConfigFrom({ token: "t", repo: "" }), null);
  assert.equal(githubConfigFrom({ token: "t", repo: "not a repo" }), null);
  assert.equal(githubConfigFrom({ token: "t", repo: "me/x/../y" }), null);
  assert.equal(githubConfigFrom({ token: "t", repo: "me/x", base: "a..b" }), null);
  assert.equal(githubConfigFrom({ token: "t", repo: "me/x", base: "release" }).base, "release");
});

/** A fake GitHub. `overrides` maps "METHOD path-prefix" to [status, body]. */
function fakeGithub(overrides = {}) {
  const calls = [];
  const fetchFn = async (url, init) => {
    const path = url.replace("https://api.github.com/repos/me/intents", "");
    calls.push({ method: init.method, path, headers: init.headers, body: init.body });
    const key = Object.keys(overrides).find((k) => `${init.method} ${path}`.startsWith(k));
    let [status, body] = key ? overrides[key] : [null, null];
    if (!key) {
      if (init.method === "GET" && path.startsWith("/contents/")) [status, body] = [404, {}];
      else if (init.method === "GET" && path.startsWith("/git/ref/"))
        [status, body] = [200, { object: { sha: "abc123" } }];
      else if (init.method === "POST" && path === "/git/refs") [status, body] = [201, {}];
      else if (init.method === "PUT") [status, body] = [201, {}];
      else if (init.method === "POST" && path === "/pulls")
        [status, body] = [201, { html_url: "https://github.com/me/intents/pull/99" }];
      else [status, body] = [500, {}];
    }
    return { ok: status >= 200 && status < 300, status, json: async () => body };
  };
  return { fetchFn, calls };
}

test("saves on a new branch, then opens a PR; never writes to the base branch", async () => {
  const { fetchFn, calls } = fakeGithub();
  const design = { version: 1, hello: "wörld" };
  const result = await saveDesignPr(fetchFn, CONFIG, "midnight", design, CSS, NOW);
  assert.deepEqual(result, {
    ok: true,
    prUrl: "https://github.com/me/intents/pull/99",
    branch: "playground/midnight-20261101-142530",
    path: "app/docs/playground/designs/midnight.json",
    cssPath: "app/docs/playground/designs/midnight.css",
  });
  assert.deepEqual(
    calls.map((c) => `${c.method} ${c.path}`),
    [
      "GET /contents/app/docs/playground/designs/midnight.json?ref=main",
      "GET /contents/app/docs/playground/designs/midnight.css?ref=main",
      "GET /git/ref/heads/main",
      "POST /git/refs",
      "PUT /contents/app/docs/playground/designs/midnight.json",
      "PUT /contents/app/docs/playground/designs/midnight.css",
      "POST /pulls",
    ],
  );
  const ref = JSON.parse(calls[3].body);
  assert.equal(ref.ref, "refs/heads/playground/midnight-20261101-142530");
  assert.equal(ref.sha, "abc123");
  const put = JSON.parse(calls[4].body);
  const putCss = JSON.parse(calls[5].body);
  assert.equal(putCss.branch, put.branch);
  assert.equal(Buffer.from(putCss.content, "base64").toString("utf8"), CSS);
  assert.equal(put.branch, "playground/midnight-20261101-142530");
  assert.notEqual(put.branch, "main");
  assert.equal(Buffer.from(put.content, "base64").toString("utf8"), designFileText(design));
  const pr = JSON.parse(calls[6].body);
  assert.equal(pr.base, "main");
  assert.equal(pr.head, "playground/midnight-20261101-142530");
  assert.ok(calls.every((c) => c.headers.authorization === `Bearer ${CONFIG.token}`));
});

test("an existing design (JSON or CSS) is never overwritten", async () => {
  const a = fakeGithub({ "GET /contents/": [200, { sha: "x" }] });
  const result = await saveDesignPr(a.fetchFn, CONFIG, "midnight", {}, CSS, NOW);
  assert.equal(result.ok, false);
  assert.equal(result.status, 409);
  assert.equal(result.error, "name_taken");
  assert.equal(a.calls.length, 1);

  const b = fakeGithub({ "GET /contents/app/docs/playground/designs/midnight.css": [200, {}] });
  const cssOnly = await saveDesignPr(b.fetchFn, CONFIG, "midnight", {}, CSS, NOW);
  assert.equal(cssOnly.error, "name_taken");
  assert.ok(!b.calls.some((c) => c.method !== "GET"));
});

test("GitHub refusals become plain messages and never contain the token", async () => {
  for (const status of [401, 403, 404]) {
    const { fetchFn } = fakeGithub({ "GET /git/ref/": [status, {}] });
    const result = await saveDesignPr(fetchFn, CONFIG, "midnight", {}, CSS, NOW);
    assert.equal(result.ok, false);
    assert.equal(result.error, "github_denied");
    assert.ok(!JSON.stringify(result).includes("SECRET"));
  }
  const server = await saveDesignPr(
    fakeGithub({ "GET /git/ref/": [500, {}] }).fetchFn,
    CONFIG,
    "midnight",
    {},
    CSS,
    NOW,
  );
  assert.equal(server.error, "github_error");
});

test("a failed commit deletes the new branch; a failed PR keeps it and says where it is", async () => {
  const a = fakeGithub({ "PUT ": [422, {}] });
  const failedPut = await saveDesignPr(a.fetchFn, CONFIG, "midnight", {}, CSS, NOW);
  assert.equal(failedPut.ok, false);
  assert.ok(
    a.calls.some((c) => c.method === "DELETE" && c.path.endsWith("midnight-20261101-142530")),
  );

  const b = fakeGithub({ "POST /pulls": [422, {}] });
  const failedPr = await saveDesignPr(b.fetchFn, CONFIG, "midnight", {}, CSS, NOW);
  assert.equal(failedPr.error, "pr_failed");
  assert.match(failedPr.message, /playground\/midnight-20261101-142530/);
  assert.ok(!b.calls.some((c) => c.method === "DELETE"));
});

test("a network error is reported without details", async () => {
  const result = await saveDesignPr(
    async () => {
      throw new Error("boom ghp_SECRET_TOKEN_VALUE");
    },
    CONFIG,
    "midnight",
    {},
    CSS,
    NOW,
  );
  assert.equal(result.ok, false);
  assert.equal(result.error, "network");
  assert.ok(!JSON.stringify(result).includes("SECRET"));
});
