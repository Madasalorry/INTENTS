import { expect, test } from "@playwright/test";
import { t } from "../../../src/lib/copy.ts";
import { maxSeq, q } from "../../lib/db.ts";
import { Events } from "../../lib/events.ts";
import { describeOrder, expectedDiscover, orderMatches } from "../../lib/oracle.ts";
import { Tester, chooseOption } from "../../lib/tester.ts";

/** Opens Discover fresh and returns the displayed names. Compares with the independent oracle. */
async function shows(v: Tester, label: string) {
  const exp = await expectedDiscover(v.userId);
  await v.tab("discover", { fresh: true });
  const empty = await v.page.getByText(t("discoverEmpty")).isVisible();
  const names = empty ? [] : await v.discoverNames();
  expect(orderMatches(names, exp.list), `${label}: Discover shows exactly the profiles the rules allow, in compatibility order\n${describeOrder(names, exp.list)}`).toBe(true);
  return { names, exp };
}

test("profile discovery and viewing: the list, its order, view events and the filtered-out counts all match the rules", async ({ browser }) => {
  const v = await Tester.create(browser, { label: "Viewer" });
  // a small, known population around the viewer (30, London, Dating, 25-40, 50 km)
  const young = await Tester.create(browser, { label: "TooYoung", age: 22 });
  const far = await Tester.create(browser, { label: "TooFar", city: "Edinburgh" });
  const nsa = await Tester.create(browser, { label: "Nsa", age: 33, intentLabel: "Short-term or FWB" });
  const match = await Tester.create(browser, { label: "Close", age: 30 });
  try {
    const seq = await maxSeq();
    const { names, exp } = await shows(v, "default filters");
    // the people built for this test land where they should
    expect(names).toContain(match.name);
    expect(names).toContain(nsa.name);
    expect(names, "too young for the viewer's 25-40").not.toContain(young.name);
    expect(names, "Edinburgh is outside 50 km").not.toContain(far.name);
    expect(names.indexOf(match.name), "same intent and age beats a far intent").toBeLessThan(names.indexOf(nsa.name));
    expect(names).not.toContain(v.name);

    // ---- what the app displayed vs what it stored vs analytics
    const listCall = v.callsTo("listDiscover").at(-1)!;
    expect(listCall.result.items.map((i: any) => i.display_name)).toEqual(names);
    for (const item of listCall.result.items) {
      // No score is sent. Since 2026-11-10 (docs/15 A8 revision) the ring's four shares (tenths) and the first photo are.
      expect(Object.keys(item).sort(), "a Discover item carries no score").toEqual(["age", "city", "display_name", "distance_km", "photo", "ring", "user_id"]);
      expect(Object.keys(item.ring).sort()).toEqual(["active", "age", "distance", "intent"]);
      for (const v of Object.values(item.ring) as number[]) expect(v >= 0 && v <= 1 && Math.round(v * 10) === v * 10, "ring shares are tenths in 0..1").toBe(true);
    }
    expect(await v.page.locator("body").innerText(), "no compatibility score or percentage on screen").not.toMatch(/compatib|%|score/i);

    const ev = await Events.since(seq, [v.userId]);
    const shown = ev.one("profiles_displayed", (e) => e.user_id === v.userId);
    expect(shown.props.count).toBe(names.length);
    // Display names are not unique (the demo seed has a "Jordan" and so does the built-in sample), so ids come from the list the app served, and
    // that same set is checked against the independent oracle.
    const servedIds: string[] = listCall.result.items.map((i: any) => i.user_id);
    expect([...servedIds].sort(), "the served people are exactly the oracle's").toEqual(exp.list.map((p) => p.id).sort());
    expect(shown.props.items.map((i: any) => i.id), "profiles_displayed lists profiles in display order").toEqual(servedIds);
    expect(shown.props.items.map((i: any) => i.position)).toEqual(names.map((_, i) => i + 1));
    expect(shown.session_id).toBe(v.sessionId);
    const out = ev.one("profiles_filtered_out", (e) => e.user_id === v.userId);
    const { photo, age, distance, intent, gender, other } = out.props;
    expect({ photo, age, distance, intent, gender, other }, "filtered-out counts follow the rules").toEqual(exp.filtered);
    expect(names.length + photo + age + distance + intent + gender + other, "count + every reason = every other profile").toBe(exp.totalOthers);

    // each profile opened once, in position order, once per session even after a reload and a second walk
    const viewed = ev.named("profile_viewed").filter((e) => e.user_id === v.userId);
    expect(viewed.map((e) => e.props.profile_id), "one profile_viewed per profile, in display order").toEqual(servedIds);
    expect(viewed.map((e) => [e.props.position, e.props.list])).toEqual(names.map((_, i) => [i + 1, "discover"]));
    expect(new Set(viewed.map((e) => e.props.dedupe_key)).size).toBe(viewed.length);
    await v.page.reload({ waitUntil: "networkidle" });
    await v.tab("discover", { fresh: true });
    await v.discoverNames();
    const after = await Events.since(seq, [v.userId]);
    expect(after.count("profile_viewed", (e) => e.user_id === v.userId), "reload and re-walk do not add profile_viewed").toBe(names.length);
    expect(after.count("profiles_displayed", (e) => e.user_id === v.userId), "nor profiles_displayed").toBe(1);

    // dwell: every profile left by Next is a skip, with a sensible dwell time
    const exits = after.named("profile_exit").filter((e) => e.user_id === v.userId && e.session_id === v.sessionId);
    const skips = exits.filter((e) => e.props.exit === "next");
    expect(skips.length, "each profile but the last of each walk is left with Next").toBe(2 * (names.length - 1));
    for (const e of exits) {
      expect(Number.isInteger(e.props.dwell_ms) && e.props.dwell_ms >= 0 && e.props.dwell_ms <= 30 * 60_000, `dwell_ms is a sane integer (${e.props.dwell_ms})`).toBe(true);
      expect(e.props.list).toBe("discover");
    }

    // the person opening a profile never creates an interest or touches tokens
    expect((await q(`select count(*)::int n from interests where sender_id=$1`, [v.userId]))[0]!.n).toBe(0);
    expect(after.count("tokens_spent", (e) => e.user_id === v.userId)).toBe(0);
    expect(await v.headerBalance()).toBe(10);
  } finally {
    await Promise.all([v, young, far, nsa, match].map((x) => x.close()));
  }
});

test("search and filtering: changing 'Who you see' changes the list as the rules say, and each change is recorded once with old and new values", async ({ browser }) => {
  const v = await Tester.create(browser, { label: "Filt" });
  const a = await Tester.create(browser, { label: "AgeLow", age: 26, gender: "Woman" });
  const b = await Tester.create(browser, { label: "AgeHigh", age: 38, gender: "Man" });
  try {
    const field = (label: string) => v.page.getByLabel(label, { exact: true });
    const save = async () => {
      await v.tab("you", { fresh: true });
      await v.page.waitForLoadState("networkidle");
    };
    const change = async (fill: () => Promise<void>) => {
      await v.tab("you", { fresh: true });
      await expect(field(t("fieldAgeFrom"))).toHaveValue(/\d+/);
      await fill();
      const seq = await maxSeq();
      const save = v.page.getByRole("button", { name: t("save"), exact: true });
      await v.hydrated(save);
      await save.click();
      await expect(v.page.getByText(t("saved"))).toBeVisible();
      await v.settle();
      return seq;
    };
    const base = await shows(v, "baseline");
    expect(base.names).toEqual(expect.arrayContaining([a.name, b.name]));

    // 1. age: 25-30 hides the 38-year-old (and everyone older)
    let seq = await change(async () => { await field(t("fieldAgeTo")).fill("30"); });
    let ev = await Events.since(seq, [v.userId]);
    const changed = ev.one("search_criteria_changed");
    expect(changed.props.fields).toEqual(["ageMax"]);
    expect(changed.props.changes).toEqual({ ageMax: [40, 30] });
    expect(changed.user_id).toBe(v.userId);
    expect(changed.session_id ?? v.sessionId).toBe(v.sessionId);
    let r = await shows(v, "age 25-30");
    expect(r.names).toContain(a.name);
    expect(r.names).not.toContain(b.name);

    // 2. show me Women: only a woman; unset-gender viewer is shown to "everyone"-profiles only, both ways
    seq = await change(async () => { await chooseOption(v.page, new RegExp(`^${t("fieldShowMe")}`), "Women"); });
    ev = await Events.since(seq, [v.userId]);
    expect(ev.one("search_criteria_changed").props.changes).toEqual({ showMe: ["everyone", "women"] });
    r = await shows(v, "show me women");
    expect(r.names, "a woman who shows everyone is visible").toContain(a.name);

    // 3. distance 1 km hides anyone beyond it (all testers are in London, the demo ones are not)
    seq = await change(async () => { await field(t("fieldDistance")).fill("1"); });
    ev = await Events.since(seq, [v.userId]);
    expect(ev.one("search_criteria_changed").props.changes).toEqual({ maxDistanceKm: [50, 1] });
    r = await shows(v, "1 km");

    // 4. deal-breaker "Dating only" keeps Dating and its neighbours, drops far intents, both ways
    seq = await change(async () => { await chooseOption(v.page, new RegExp(`^${t("fieldDealbreaker")}`), "Dating only"); });
    ev = await Events.since(seq, [v.userId]);
    expect(ev.one("search_criteria_changed").props.fields).toEqual(["intentDealbreaker"]);
    r = await shows(v, "deal-breaker dating");

    // saving without changing anything records nothing
    const same = await change(async () => undefined);
    expect((await Events.since(same, [v.userId])).count("search_criteria_changed"), "an unchanged save is not a change").toBe(0);
    void save;
  } finally {
    await Promise.all([v, a, b].map((x) => x.close()));
  }
});
