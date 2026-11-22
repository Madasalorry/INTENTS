import { expect, test } from "@playwright/test";
import { Tester } from "../../lib/tester.ts";

// The playground tab writes "intents-playground-v1" after a publish so an open demo tab can refresh.
// The live app must treat it as a signal only: an old local copy must never override the server's design.
test("an old local copy of a published design does not override the server on load", async ({ browser }) => {
  const v = await Tester.create(browser, { label: "Viewer" });
  try {
    const accent = () => v.page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--color-accent").trim());
    const before = await accent();
    expect(before, "the built-in accent is set").not.toBe("");

    // a stale copy, as left behind by a publish made earlier in this browser
    await v.page.evaluate(() => localStorage.setItem("intents-playground-v1", JSON.stringify({ theme: { tokens: { "--color-accent": "#ff0000" } } })));
    await v.page.reload({ waitUntil: "networkidle" });
    await expect.poll(accent, { message: "the stale local copy is not applied on load" }).toBe(before);
    expect(await v.page.evaluate(() => localStorage.getItem("intents-playground-v1")), "the live app does not rewrite it").toContain("#ff0000");
  } finally {
    await v.close();
  }
});
