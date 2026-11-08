import { expect, test } from "@playwright/test";
import { t } from "../../../src/lib/copy.ts";
import { CASUAL_STYLE_LABEL } from "../../../src/lib/intents-mode.ts";
import { q } from "../../lib/db.ts";
import { Tester, chooseOption } from "../../lib/tester.ts";

const mode = async (userId: string) =>
  (await q(`select copy_mode, casual_style from profiles where user_id = $1`, [userId]))[0];

test("Casual wording on You: on opens the styles, a pick saves, off clears, an intent change resets it", async ({ browser }) => {
  const me = await Tester.create(browser, { label: "Casual", intentLabel: "Short-term or FWB" });
  try {
    await me.tab("you", { fresh: true });
    const page = me.page;
    const toggle = page.getByRole("switch", { name: t("casualSwitch") });
    await me.hydrated(toggle);
    const style = (key: keyof typeof CASUAL_STYLE_LABEL) =>
      page.getByRole("button", { name: CASUAL_STYLE_LABEL[key], exact: true });

    // Off by default; nothing stored
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await expect(style("fwb")).toHaveCount(0);
    expect(await mode(me.userId)).toEqual({ copy_mode: "standard", casual_style: null });

    // Switching on only opens the styles: still nothing stored until a pick
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await expect(page.getByText(t("casualStyleHint"), { exact: true })).toBeVisible();
    await expect(style("fwb")).toBeVisible();
    await me.settle();
    expect(await mode(me.userId), "on without a pick saves nothing").toEqual({ copy_mode: "standard", casual_style: null });

    // A pick saves casual mode with that style; another pick changes it
    await style("fwb").click();
    await expect.poll(() => mode(me.userId)).toEqual({ copy_mode: "casual", casual_style: "fwb" });
    await expect(style("fwb")).toHaveAttribute("aria-pressed", "true");
    await style("chat_first").click();
    await expect.poll(() => mode(me.userId)).toEqual({ copy_mode: "casual", casual_style: "chat_first" });
    await expect(style("fwb")).toHaveAttribute("aria-pressed", "false");

    // Off saves at once and clears the style
    await toggle.click();
    await expect.poll(() => mode(me.userId)).toEqual({ copy_mode: "standard", casual_style: null });
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await expect(style("fwb")).toHaveCount(0);

    // On again with a style, then save a different intent: the server resets casual mode and the
    // switch goes, without a reload
    await toggle.click();
    await style("fun").click();
    await expect.poll(() => mode(me.userId)).toEqual({ copy_mode: "casual", casual_style: "fun" });
    await chooseOption(page, new RegExp(`^${t("fieldYourIntent")}`), "Dating");
    await expect(toggle, "hidden as soon as the form's intent is not Short-term or FWB").toHaveCount(0);
    await page.getByRole("button", { name: t("save"), exact: true }).click();
    await expect(page.getByText(t("saved"), { exact: true })).toBeVisible();
    await expect.poll(() => mode(me.userId)).toEqual({ copy_mode: "standard", casual_style: null });
    await chooseOption(page, new RegExp(`^${t("fieldYourIntent")}`), "Short-term or FWB");
    await expect(toggle, "the saved intent is Dating, so the switch stays away until saved").toHaveCount(0);
  } finally {
    await me.close();
  }
});
