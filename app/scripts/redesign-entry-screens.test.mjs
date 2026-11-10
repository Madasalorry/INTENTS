// Three more Design Playground redesigns in the Discovery style: the sign-in pages, the privacy notice page,
// and the Express interest sheet with Discover's empty state. These checks keep them in the playground only,
// keep their wording on the live copy keys (no new wording, and no privacy text written), and keep the
// sender's sheet within docs/12 and docs/15 A10.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const read = (rel) => readFileSync(join(SRC, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const copy = read("lib/copy.ts");
const walk = (dir) => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));

const SCREENS = {
  SignInPlayground: {
    id: "signin-redesign",
    caption: "Design Playground only — Sign-in pages, Discovery style",
    keys: ["appName", "loginTitle", "loginBody", "loginEmail", "loginPassword", "loginName", "loginSignIn", "loginCreate", "loginFailed", "loginCheckEmail", "loginForgot", "loginSwitchToCreate", "loginSwitchToSignIn", "forgotTitle", "forgotBody", "forgotSend", "forgotSent", "resetTitle", "resetNewPassword", "resetSave", "resetDone", "backToSignIn"],
  },
  NoticePlayground: {
    id: "notice-redesign",
    caption: "Design Playground only — Privacy notice page, Discovery style",
    keys: ["noticeTitle", "noticePlaceholderNote", "noticeBody", "noticeAgree", "noticeWorking", "noticeError"],
  },
  ExpressPlayground: {
    id: "express-redesign",
    caption: "Design Playground only — Express interest sheet and empty Discover, Discovery style",
    keys: ["expressInterest", "tokensLeftToday", "levelStandard", "levelHigh", "levelStrong", "costStandard", "costHigh", "costStrong", "sendInterest", "notNow", "discoverEmpty"],
  },
};

for (const [file, spec] of Object.entries(SCREENS)) {
  const source = read(`components/playground/${file}.tsx`);
  const code = strip(source);

  test(`${file}: playground only, opens on Variation A, listed in the preview`, () => {
    assert.ok(source.includes(spec.caption));
    assert.match(source, /useState<Variation>\("A"\)/);
    assert.match(read("lib/playground/types.ts"), new RegExp(`"${spec.id}"`));
    assert.match(read("components/playground/preview/screens.tsx"), new RegExp(`screen === "${spec.id}"\\) return <${file} />`));
    assert.match(read("components/playground/preview/preview-stage.tsx"), new RegExp(`"${spec.id}": ".+ \\(redesign\\)"`));
    const importers = walk(SRC)
      .filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith(`${file}.tsx`) && readFileSync(f, "utf8").includes(file))
      .map((f) => relative(SRC, f));
    assert.deepEqual(importers, ["components/playground/preview/screens.tsx"]);
  });

  test(`${file}: wording only through the live copy keys`, () => {
    for (const key of spec.keys) {
      assert.match(source, new RegExp(`"${key}"`), key);
      assert.match(copy, new RegExp(`\\b${key}:`), `${key} exists in copy.ts`);
    }
  });

  test(`${file}: no signing in, saving, sending or fetching; draggable sections; Radix and motion`, () => {
    assert.doesNotMatch(code, /fetch\(|createServerFn|useQuery|@\/lib\/auth|navigate\(|intents\.functions|allocateInterest/);
    assert.match(code, /SectionStack/);
    assert.match(code, /DesignControls/);
    assert.match(code, /Switch\.Root/);
    assert.match(code, /useReducedMotion/);
    assert.doesNotMatch(code, /countdown|timer|last chance|hurry|Compatibility|\.value\}%/i);
  });
}

test("the notice redesign writes no privacy or terms wording of its own", () => {
  const code = strip(read("components/playground/NoticePlayground.tsx"));
  // Every visible string inside JSX text is a <T k=...> or a playground control label / mock note.
  assert.doesNotMatch(code, /personal data|retain|retention|GDPR|delete your|we collect|we keep/i);
  assert.match(code, /<T k="noticeBody" \/>/);
});

test("the Express interest sheet keeps docs/12 and docs/15 A10: no default pick, Send only after a pick, Not now sends nothing", () => {
  const code = strip(read("components/playground/ExpressPlayground.tsx"));
  assert.match(code, /useState<Level \| null>\(null\)/, "no level is picked to start with");
  assert.match(code, /setLevel\(null\)/, "opening the sheet clears any earlier pick");
  assert.match(code, /disabled=\{!level\}/, "Send interest waits for a pick");
  assert.match(code, /aria-pressed=\{level === item\.id\}/);
  assert.match(code, /<T k="notNow" \/>/);
  assert.match(code, /<T k="tokensLeftToday" vars=\{\{ n: Number\(balance\) \}\} \/>/);
  // Costs are the sender's own view: they sit in the sheet with the levels, nowhere else on the card.
  assert.equal((code.match(/item\.cost/g) ?? []).length, 1);
});
