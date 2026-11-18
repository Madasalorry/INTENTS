import { expect, test } from "@playwright/test";
import { t } from "../../../src/lib/copy.ts";
import { BASE_URL, OUTSIDER_EMAIL, TESTER_PASSWORD } from "../../lib/config.mjs";
import { observe } from "../../lib/checks.ts";
import { eventsSince, maxSeq, q } from "../../lib/db.ts";
import { Tester } from "../../lib/tester.ts";

test("sign-up, notice, onboarding, sign-out and sign-in are recorded once and attributed to the right session", async ({ browser }) => {
  const start = await maxSeq();
  const a = await Tester.create(browser, { label: "Auth" });
  try {
    // What the user did -> what the app showed
    expect(await a.headerBalance()).toBe(10);

    // Stored
    const user = (await q(`select * from "user" where lower(email)=lower($1)`, [a.email]))[0]!;
    expect(user.id).toBe(a.userId);
    const profile = (await q(`select * from profiles where user_id=$1`, [a.userId]))[0]!;
    expect(profile.display_name).toBe(a.name);
    const account = (await q(`select * from token_accounts where user_id=$1`, [a.userId]))[0]!;
    expect([Number(account.balance), Number(account.daily_spend)]).toEqual([10, 0]);

    // Analytics
    const first = await eventsSince(start, [a.userId]);
    const named = (n: string) => first.filter((e) => e.name === n && (e.user_id === a.userId || e.subject_id === a.userId));
    expect(named("sign_in")).toHaveLength(1);
    expect(named("sign_in")[0]!.props.method).toBe("sign_up");
    // Owner decision 2026-11-13: the privacy notice is skipped in DEMO_MODE, so no consent is recorded.
    expect(named("notice_accepted")).toHaveLength(0);
    expect(named("session_start")).toHaveLength(1);
    expect(named("session_start")[0]!.session_id).toBe(a.sessionId);
    if (named("sign_in")[0]!.session_id == null) {
      observe("analytics", "sign_in events carry no session_id, so a sign-in cannot be joined to the session it opened (session_start follows with the id). Sign-ins are still attributed to the right person.");
    }
    // No event carries an email or password.
    expect(JSON.stringify(first.map((e) => e.props))).not.toContain(a.email);
    expect(JSON.stringify(first.map((e) => e.props))).not.toContain(TESTER_PASSWORD);

    // Sign out, sign in again: a new sign_in event, a new session.
    await a.signOut();
    await expect(a.page.getByText(t("landingBody"))).toBeVisible();
    const signOuts = (await eventsSince(start, [a.userId])).filter((e) => e.name === "sign_out");
    expect(signOuts).toHaveLength(1);
    const oldSession = a.sessionId;
    await a.signIn();
    expect(a.sessionId).not.toBe(oldSession);
    const after = await eventsSince(start, [a.userId]);
    const signIns = after.filter((e) => e.name === "sign_in");
    expect(signIns.map((e) => e.props.method)).toEqual(["sign_up", "sign_in"]);
    expect(after.filter((e) => e.name === "session_start")).toHaveLength(2);
    const seqs = after.map((e) => Number(e.seq));
    expect(seqs).toEqual([...seqs].sort((x, y) => x - y));
  } finally {
    await a.close();
  }
});

test("a wrong password is refused, shown to the user, and logged without any identity", async ({ browser }) => {
  const a = await Tester.create(browser, { label: "BadPw" });
  await a.signOut();
  const start = await maxSeq();
  const page = a.page;
  await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
  await page.getByLabel(t("loginEmail")).fill(a.email);
  await page.getByLabel(/Password/).fill("not-the-password-1");
  await page.getByRole("button", { name: t("loginSignIn") }).click();
  await expect(page.getByRole("alert")).toHaveText(t("loginFailed"));
  const rows = await q(`select * from events where seq > $1 and name='sign_in_failed'`, [start]);
  expect(rows).toHaveLength(1); // one attempt, one event
  expect(rows[0]!.props.reason).toBe("bad_credentials");
  expect(rows[0]!.user_id).toBeNull();
  expect(JSON.stringify(rows[0]!.props)).not.toContain(a.email);
  expect((await q(`select 1 from events where seq > $1 and name='sign_in' and user_id=$2`, [start, a.userId])).length).toBe(0);
  await a.close();
});

test("an email that is not on the allowlist cannot create an account", async ({ browser }) => {
  const start = await maxSeq();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
  const nameField = page.getByLabel(t("loginName"));
  await expect(async () => {
    if (!(await nameField.isVisible())) await page.getByRole("button", { name: t("loginSwitchToCreate") }).click();
    await expect(nameField).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await nameField.fill("Outsider");
  await page.getByLabel(t("loginEmail")).fill(OUTSIDER_EMAIL);
  await page.getByLabel(/Password/).fill(TESTER_PASSWORD);
  await page.getByRole("button", { name: t("loginCreate") }).click();
  await expect(page.getByRole("alert")).toHaveText(t("loginNotAllowed"));
  expect(await q(`select 1 from "user" where lower(email)=lower($1)`, [OUTSIDER_EMAIL])).toHaveLength(0);
  const failed = await q(`select * from events where seq > $1 and name='sign_in_failed'`, [start]);
  expect(failed).toHaveLength(1);
  expect(failed[0]!.props.reason).toBe("not_allowed");
  expect(failed[0]!.user_id).toBeNull();
  expect(JSON.stringify(failed[0]!.props)).not.toContain(OUTSIDER_EMAIL);
  await ctx.close();
});
