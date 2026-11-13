// Section order on live screens, from the order saved in the playground (Design Playground only).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { liveOrder } from "../src/lib/live-section-order.ts";
import { readPublished } from "../src/lib/published-design.ts";
import { MODULE_IDS } from "../src/components/screens/modules.ts";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(APP, rel), "utf8");
const DISCOVER = [
  { id: "ring", from: ["ring"] },
  { id: "profile", from: ["card", "level"] },
  { id: "nav", from: [] },
];

test("nothing saved keeps the built-in order", () => {
  assert.deepEqual(liveOrder(DISCOVER, undefined), ["ring", "profile", "nav"]);
  assert.deepEqual(liveOrder(DISCOVER, []), ["ring", "profile", "nav"]);
});

test("a saved order moves the parts; a part sits where its first section sits; Previous / Next stays last", () => {
  assert.deepEqual(liveOrder(DISCOVER, ["level", "ring", "card", "chart"]), [
    "profile",
    "ring",
    "nav",
  ]);
  assert.deepEqual(liveOrder(DISCOVER, ["card", "ring"]), ["profile", "ring", "nav"]);
  assert.deepEqual(liveOrder(DISCOVER, ["chart", "ring"]), ["ring", "profile", "nav"]);
});

test("junk is ignored: unknown ids, repeats and partial lists never drop or duplicate a part", () => {
  for (const saved of [["nope"], ["ring", "ring", "ring"], ["level"], ["", "x", "card"]]) {
    const out = liveOrder(DISCOVER, saved);
    assert.deepEqual([...out].sort(), ["nav", "profile", "ring"]);
    assert.equal(out.at(-1), "nav");
  }
});

test("the reader keeps only well-formed screen keys and ids", () => {
  const look = readPublished(
    JSON.stringify({
      layout: {
        modules: [],
        screens: {
          "discovery:A": ["level", "ring", 5, "bad id!"],
          "bad key": ["ring"],
          "you:B": "nope",
        },
      },
    }),
    MODULE_IDS,
    [],
  );
  assert.deepEqual(look.screens, { "discovery:A": ["level", "ring"] });
  assert.deepEqual(readPublished("{}", MODULE_IDS, []).screens, {});
});

test("wiring: the route provides the saved orders and Discover renders by them", () => {
  const route = read("src/routes/index.tsx");
  assert.match(route, /SectionOrderContext\.Provider value=\{screens\}/);
  assert.match(route, /useLiveSectionOrder\("discovery:A", DISCOVER_SECTIONS\)/);
  assert.match(route, /order\.map\(\(id\) => \(/);
  assert.match(
    read("src/components/screens/design-context.ts"),
    /SectionOrderContext = createContext<Record<string, string\[\]>>\(\{\}\)/,
  );
});

const CHAT = [
  { id: "match", from: ["match"] },
  { id: "actions", from: ["actions"] },
  { id: "messages", from: ["messages"] },
  { id: "composer", from: [] },
];

test("Chat: the built-in order, a saved order, and the message box always last", () => {
  assert.deepEqual(liveOrder(CHAT, undefined), ["match", "actions", "messages", "composer"]);
  assert.deepEqual(liveOrder(CHAT, ["messages", "match", "actions", "composer"]), [
    "messages",
    "match",
    "actions",
    "composer",
  ]);
  assert.deepEqual(liveOrder(CHAT, ["composer", "messages", "actions", "match"]), [
    "messages",
    "actions",
    "match",
    "composer",
  ]);
});

test("wiring: the live Chat card renders its parts by the saved order and keeps the dialogs", () => {
  const chat = read("src/components/screens/chat.tsx");
  assert.match(chat, /useLiveSectionOrder\("chat:B", CHAT_SECTIONS\)/);
  assert.match(chat, /composer", from: \[\]/);
  assert.match(chat, /order\.map\(\(id\) => \(/);
  assert.match(chat, /<ConfirmDialog\s+open=\{confirmBlock\}/);
  assert.match(chat, /<ConfirmDialog\s+open=\{confirmUnmatch\}/);
});

const YOU_TOP = [
  { id: "header", from: ["header"] },
  { id: "tabs", from: ["mode", "form"] },
];
const YOU_EDIT = [
  { id: "form", from: ["form"] },
  { id: "allocations", from: ["allocations"] },
  { id: "save", from: [] },
];

test("You: the photo ring and tabs move; in the edit view the form and graph move, and Save is always last", () => {
  assert.deepEqual(liveOrder(YOU_TOP, undefined), ["header", "tabs"]);
  assert.deepEqual(liveOrder(YOU_TOP, ["mode", "form", "header"]), ["tabs", "header"]);
  assert.deepEqual(liveOrder(YOU_EDIT, undefined), ["form", "allocations", "save"]);
  assert.deepEqual(liveOrder(YOU_EDIT, ["allocations", "save", "form"]), [
    "allocations",
    "form",
    "save",
  ]);
  assert.deepEqual(liveOrder(YOU_EDIT, ["save", "allocations", "form", "bogus"]), [
    "allocations",
    "form",
    "save",
  ]);
});

test("wiring: live You reads you:B for both lists, keeps Save and the note together, and the graph stays optional", () => {
  const you = read("src/components/screens/you.tsx");
  assert.equal((you.match(/useLiveSectionOrder\("you:B"/g) ?? []).length, 2);
  assert.match(you, /topOrder\.map\(\(id\) => \(/);
  assert.match(you, /editOrder\.map\(\(id\) => \(/);
  assert.match(you, /allocations: props\.allocations \? \(/);
  assert.match(you, /onClick=\{props\.onSave\}[\s\S]{0,200}\{note &&/);
});
