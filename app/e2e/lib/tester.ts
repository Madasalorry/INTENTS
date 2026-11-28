import { appendFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { t } from "../../src/lib/copy.ts";
import { APP_ROOT, BASE_URL, POOL, TESTER_PASSWORD } from "./config.mjs";
import { q } from "./db.ts";
import { decodeServerFnBody, decodeServerFnRequest, serverFnName, serverFnPath } from "./seroval.ts";

/**
 * Pick an option in a labelled dropdown, native `<select>` or the kit's Radix Select
 * (src/components/ui/select.tsx): open the box, click the option, wait for the list to close.
 */
export async function chooseOption(page: Page, label: RegExp, option: string) {
  const control = page.getByLabel(label);
  if ((await control.evaluate((el) => el.tagName)) === "SELECT") {
    await control.selectOption({ label: option });
    return;
  }
  await control.click();
  const list = page.getByRole("listbox");
  await list.getByRole("option", { name: option, exact: true }).click();
  await expect(list).toBeHidden();
  await expect(control).toContainText(option);
}

/** A 8x8 PNG. The app resizes photos in the browser, so any valid image works. */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFklEQVR4nGP8z8Dwn4EIwESMolGFhBUCABoBAhGkhEdbAAAAAElFTkSuQmCC",
  "base64",
);

export type Level = "standard" | "high" | "strong";
export const LEVELS: Level[] = ["standard", "high", "strong"];
export const LEVEL_LABEL: Record<Level, string> = { standard: t("levelStandard"), high: t("levelHigh"), strong: t("levelStrong") };

/** One call from the browser to the app's backend, as seen on the wire. */
export type BackendCall = {
  at: number;
  fn: string;
  method: string;
  status: number;
  request: any;
  result: any;
};

export const SESSIONS_FILE = join(APP_ROOT, "e2e", ".out", "sessions.jsonl");

// Emails handed out in this worker, and a queue so two parallel creates never pick the same one.
const claimed = new Set<string>();
let queue: Promise<unknown> = Promise.resolve();
function nextFreeEmail(): Promise<string> {
  const job = queue.then(async () => {
    const used = new Set((await q(`select lower(email) as e from "user"`)).map((r) => r.e as string));
    const free = POOL.find((e) => !used.has(e) && !claimed.has(e));
    if (!free) throw new Error("The e2e tester pool is used up. Raise POOL_SIZE in e2e/lib/config.mjs.");
    claimed.add(free);
    return free;
  });
  queue = job.catch(() => undefined);
  return job;
}

let counter = 0;
let ipCounter = Math.floor(Math.random() * 30000);

export class Tester {
  readonly calls: BackendCall[] = [];
  private pending: Promise<void>[] = [];
  userId = "";
  sessionId = "";
  /** The tab the person is on. The app opens on Discover. */
  active: "discover" | "inbox" | "chat" | "you" = "discover";
  /** Every screen opened since the last sign-in or reload, in order: what `screen_viewed` should have recorded. */
  visits: string[] = [];

  private constructor(
    readonly ctx: BrowserContext,
    readonly page: Page,
    readonly email: string,
    readonly name: string,
  ) {
    ctx.on("response", (response) => {
      const url = response.url();
      if (!url.includes("/_serverFn/") && !url.includes("/api/v1/")) return;
      const request = response.request();
      this.pending.push(
        (async () => {
          const text = await response.text().catch(() => "");
          this.calls.push({
            at: Date.now(),
            fn: url.includes("/api/v1/") ? new URL(url).pathname : serverFnName(url),
            method: request.method(),
            status: response.status(),
            request: decodeServerFnRequest(request.postData()),
            result: decodeServerFnBody(text),
          });
        })(),
      );
    });
  }

  /** Waits until every backend call seen so far has been read. */
  async settle() {
    await this.page.waitForLoadState("networkidle").catch(() => undefined);
    while (this.pending.length) await this.pending.shift();
  }

  callsTo(fn: string) {
    return this.calls.filter((c) => c.fn === fn);
  }

  /** New browser context, signed up, notice accepted, profile created and (by default) one photo added. */
  static async create(
    browser: Browser,
    opts: {
      label: string;
      age?: number;
      city?: string;
      gender?: "Man" | "Woman" | "Non-binary" | "Prefer not to say" | "";
      intentLabel?: string;
      onboard?: boolean;
      photo?: boolean;
      email?: string;
    },
  ) {
    const email = opts.email ?? (await nextFreeEmail());
    const name = `${opts.label}${++counter}${Math.random().toString(36).slice(2, 5)}`.replace(/[^A-Za-z0-9]/g, "");
    // Production builds rate-limit sign-up and sign-in per client address (a few per 10 s). Each tester is a
    // different person on a different connection, so give each its own address.
    const n = ++ipCounter;
    const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": `10.77.${(n >> 8) & 255}.${n & 255}` } });
    const page = await ctx.newPage();
    const tester = new Tester(ctx, page, email, name);
    // An account that already exists (the owner, on a re-used database) signs in instead.
    if (opts.email && (await q(`select 1 from "user" where lower(email) = lower($1)`, [email])).length > 0) {
      await tester.signIn({ expectApp: false });
      return tester;
    }
    await tester.signUp();
    if (opts.onboard !== false) {
      await tester.acceptNotice();
      await tester.onboard({ age: opts.age, city: opts.city, gender: opts.gender, intentLabel: opts.intentLabel });
      if (opts.photo !== false) await tester.addPhoto();
    }
    return tester;
  }

  /** Create-account form. Retries the first click because the dev server may not have hydrated the page yet. */
  async signUp() {
    const { page } = this;
    await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
    const nameField = page.getByLabel(t("loginName"));
    await expect(async () => {
      if (!(await nameField.isVisible())) await page.getByRole("button", { name: t("loginSwitchToCreate") }).click();
      await expect(nameField).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await nameField.fill(this.name);
    await page.getByLabel(t("loginEmail")).fill(this.email);
    await page.getByLabel(/Password/).fill(TESTER_PASSWORD);
    const create = page.getByRole("button", { name: t("loginCreate") });
    await this.hydrated(create);
    await create.click();
    await page.waitForURL(`${BASE_URL}/`);
    await this.settle();
    await this.recordSession();
  }

  /** Sign-in form, for an account that already exists. */
  async signIn(opts: { expectApp?: boolean } = {}) {
    const { page } = this;
    await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle" });
    await page.getByLabel(t("loginEmail")).fill(this.email);
    await page.getByLabel(/Password/).fill(TESTER_PASSWORD);
    const signIn = page.getByRole("button", { name: t("loginSignIn") });
    await this.hydrated(signIn);
    await signIn.click();
    const callsBefore = this.calls.length;
    await page.waitForURL(`${BASE_URL}/`);
    // An account with no profile yet (the owner's) lands on the privacy notice, not the app.
    if (opts.expectApp !== false) {
      await expect(this.nav("discover")).toBeVisible();
      await this.screenReported("discover", callsBefore);
    }
    await this.settle();
    this.active = "discover";
    this.visits = ["discover"];
    await this.recordSession();
  }

  /** The same person on another device: a new browser context, signed in with the same account. */
  async secondDevice(browser: Browser, ip: string) {
    const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": ip } });
    const device = new Tester(ctx, await ctx.newPage(), this.email, this.name);
    await device.signIn();
    return device;
  }

  /** Reloads the page; the app starts again on Discover. */
  async reload() {
    await this.page.reload({ waitUntil: "networkidle" });
    this.active = "discover";
    this.visits.push("discover");
    await this.settle();
  }

  /** Remembers which Better Auth session belongs to which person, for the audit's attribution check. */
  async recordSession() {
    const user = (await q(`select id from "user" where lower(email) = lower($1)`, [this.email]))[0];
    if (!user) return;
    this.userId = user.id;
    const rows = await q(`select id from session where "userId" = $1 order by "createdAt" desc limit 1`, [this.userId]);
    this.sessionId = rows[0]?.id ?? "";
    mkdirSync(dirname(SESSIONS_FILE), { recursive: true });
    appendFileSync(SESSIONS_FILE, JSON.stringify({ session_id: this.sessionId, user_id: this.userId, email: this.email }) + "\n");
  }

  /** The dev server renders before React attaches handlers: wait until this element has them. */
  async hydrated(locator: ReturnType<Page["locator"]>) {
    await locator.waitFor({ state: "attached" });
    await locator.evaluate(async (el) => {
      for (let i = 0; i < 100 && !Object.keys(el).some((k) => k.startsWith("__reactProps")); i += 1) await new Promise((r) => setTimeout(r, 100));
    });
  }

  async acceptNotice() {
    // In DEMO_MODE the privacy notice is skipped (owner decision 2026-11-13), so the button may never
    // appear; tolerate its absence and move on.
    const agree = this.page.getByRole("button", { name: t("noticeAgree") });
    try {
      await agree.waitFor({ state: "visible", timeout: 3000 });
    } catch {
      return;
    }
    await this.hydrated(agree);
    await agree.click();
  }

  async onboard(opts: { age?: number; city?: string; gender?: string; intentLabel?: string } = {}) {
    const { page } = this;
    await page.getByLabel(t("fieldName"), { exact: true }).fill(this.name);
    await page.getByLabel(t("fieldAge"), { exact: true }).fill(String(opts.age ?? 30));
    await page.getByLabel(t("fieldCity"), { exact: true }).fill(opts.city ?? "London");
    if (opts.gender) await chooseOption(page, /^Gender/, opts.gender);
    if (opts.intentLabel) await chooseOption(page, new RegExp(`^${t("fieldIntent")}`), opts.intentLabel);
    const submit = page.getByRole("button", { name: t("onboardingSubmit") });
    await this.hydrated(submit);
    await submit.click();
    await expect(this.nav("discover")).toBeVisible();
    await this.settle();
    await this.recordSession();
  }

  async addPhoto() {
    await this.tab("you");
    const input = this.page.locator('input[type="file"]');
    await this.hydrated(input);
    await input.setInputFiles({ name: "p.png", mimeType: "image/png", buffer: PNG });
    await expect(this.page.getByRole("button", { name: "Remove last" })).toBeVisible();
    await this.settle();
  }

  nav(name: "discover" | "inbox" | "chat" | "you") {
    return this.page.locator("nav button").filter({ hasText: new RegExp(`^${name}$`, "i") });
  }

  /**
   * Opens a tab and waits until that tab's data has arrived. Discover shows "No one new right now"
   * while it is still loading, so an empty-looking screen is not proof the list is empty.
   */
  async tab(name: "discover" | "inbox" | "chat" | "you", opts: { fresh?: boolean } = {}) {
    // Tapping the tab you are already on does not reload it. `fresh` leaves and comes back, which does.
    if (this.active === name) {
      if (!opts.fresh) return void (await this.settle());
      await this.tab(name === "you" ? "chat" : "you");
    }
    this.active = name;
    this.visits.push(name);
    const loads = { discover: "listDiscover", inbox: "listInbox", chat: "listMatches", you: "getMe" }[name];
    const before = this.calls.length;
    await this.nav(name).click();
    if (loads) {
      await expect.poll(async () => (await this.settle(), this.calls.slice(before).some((c) => c.fn === loads)), { message: `${loads} answered`, timeout: 15_000 }).toBe(true);
    }
    // The app reports each screen with a fire-and-forget request. Wait for it, so the next action cannot overtake it.
    await this.screenReported(name, before);
    await this.page.waitForLoadState("networkidle").catch(() => undefined);
  }

  /** Waits until the app's `screen_viewed` report for `screen` has been sent and answered. */
  async screenReported(screen: string, since = 0) {
    await expect
      .poll(async () => (await this.settle(), this.calls.slice(since).some((c) => c.fn === "trackClient" && c.request?.name === "screen_viewed" && c.request?.props?.screen === screen)), {
        message: `screen_viewed ${screen} reported`,
        timeout: 15_000,
      })
      .toBe(true);
  }

  /** The balance shown in the page header, e.g. "7 INTENTS today" -> 7. Read via the copy key so it
   *  survives wording changes (the header word is `tokensToday` in copy.ts, whatever it says). */
  async headerBalance() {
    const suffix = t("tokensToday", { n: 0 }).replace(/^\s*0\s*/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const text = await this.page.getByText(new RegExp(`\\d+\\s+${suffix}`)).first().innerText();
    return Number(text.match(/(\d+)/)![1]);
  }

  /** The profile card on screen: "Name, 33" -> { name, age }. */
  async currentCard() {
    const heading = await this.page.locator("article h2").first().innerText();
    const [name, age] = heading.split(",").map((s) => s.trim());
    return { name: name!, age: Number(age) };
  }

  /** "2 of 5" under the card -> { index: 2, total: 5 } (1-based, as the app shows it). */
  async position() {
    const text = await this.page.getByText(/^\d+ of \d+$/).first().innerText();
    const [, index, total] = text.match(/(\d+) of (\d+)/)!;
    return { index: Number(index), total: Number(total) };
  }

  /** Walks Discover with Next and returns every name in list order. Opens each profile once. */
  async discoverNames() {
    await this.tab("discover");
    const names: string[] = [];
    await expect(this.page.locator("article h2").first()).toBeVisible();
    for (let guard = 0; guard < 200; guard += 1) {
      names.push((await this.currentCard()).name);
      const next = this.page.getByRole("button", { name: t("discoverNext") });
      // With one profile there is no Previous/Next bar at all.
      if ((await next.count()) === 0 || (await next.isDisabled())) break;
      await next.click();
      await this.page.waitForLoadState("networkidle").catch(() => undefined);
    }
    return names;
  }

  /** Steps through Discover until `name` is on screen. Returns false when the person is not in the list. */
  async openInDiscover(name: string) {
    await this.tab("discover");
    // Back to the start of the list: Discover remembers where you were.
    const previous = this.page.getByRole("button", { name: t("discoverPrevious") });
    while ((await previous.count()) > 0 && (await previous.isEnabled())) await previous.click();
    for (let guard = 0; guard < 200; guard += 1) {
      const empty = await this.page.getByText(t("discoverEmpty")).isVisible().catch(() => false);
      if (empty) return false;
      await expect(this.page.locator("article h2").first()).toBeVisible();
      if ((await this.currentCard()).name === name) return true;
      const next = this.page.getByRole("button", { name: t("discoverNext") });
      if ((await next.count()) === 0 || (await next.isDisabled())) return false;
      await next.click();
      await this.page.waitForLoadState("networkidle").catch(() => undefined);
    }
    return false;
  }

  /**
   * Expresses interest at `level` from the card on screen: opens the Express interest sheet
   * (src/components/screens/profile.tsx), picks the level, then taps Send interest.
   */
  async choose(level: Level) {
    const before = this.calls.length;
    await this.page.getByRole("button", { name: new RegExp(`^${t("expressInterest")}`) }).first().click();
    const sheet = this.page.getByRole("dialog");
    await sheet.getByRole("button", { name: new RegExp(`^${LEVEL_LABEL[level]}`) }).click();
    await sheet.getByRole("button", { name: t("sendInterest") }).click();
    await expect(sheet).toBeHidden();
    await expect.poll(async () => (await this.settle(), this.calls.slice(before).some((c) => /sendInterest|reciprocate/.test(c.fn)))).toBe(true);
    const call = this.calls.slice(before).find((c) => /sendInterest|reciprocate/.test(c.fn))!;
    // A reply that matches sends the person to Chat.
    if (call.fn === "reciprocate" && call.result?.ok) this.active = "chat";
    return call;
  }

  /**
   * Free accept from the Inbox (Free_RSVP): clicks Accept and waits for the acceptFree server call.
   */
  async accept() {
    const before = this.calls.length;
    await this.page.getByRole("button", { name: new RegExp(`^${t("acceptFree")}`) }).first().click();
    await expect.poll(async () => (await this.settle(), this.calls.slice(before).some((c) => c.fn === "acceptFree"))).toBe(true);
    const call = this.calls.slice(before).find((c) => c.fn === "acceptFree")!;
    if (call.result?.ok) this.active = "chat";
    return call;
  }

  /**
   * Calls a POST server function as this person, from their signed-in session, for an action the screen
   * offers no button for (production build only). Same wire format the app itself sends.
   */
  async callServerFn(fn: string, data: Record<string, string>) {
    const keys = Object.keys(data);
    const body = {
      t: {
        t: 10, i: 0,
        p: {
          k: ["data", "context"],
          v: [
            { t: 10, i: 1, p: { k: keys, v: keys.map((k) => ({ t: 1, s: data[k] })) }, o: 0 },
            { t: 11, i: 2, p: { k: ["bearerToken"], v: [{ t: 2, s: 1 }] }, o: 0 },
          ],
        },
        o: 0,
      },
      f: 127,
      m: [],
    };
    // From inside the page, so the request is same-origin with the person's own cookies, like the app's own calls.
    const out = await this.page.evaluate(
      async ({ url, body }) => {
        const response = await fetch(url, {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json", accept: "application/json", "x-tsr-serverFn": "true" },
          body: JSON.stringify(body),
        });
        return { status: response.status, text: await response.text() };
      },
      { url: serverFnPath(fn), body },
    );
    return { status: out.status, text: out.text, result: decodeServerFnBody(out.text) as any };
  }

  /** Opens the Inbox fresh and returns the names shown on its cards, in order. */
  async inboxNames() {
    await this.tab("inbox", { fresh: true });
    const names = await this.page.locator("article h2").allInnerTexts();
    return names.map((n) => n.split(",")[0]!.trim());
  }

  /** Opens a sender's profile from their Inbox card ("Open profile"). */
  async openFromInbox(senderName: string) {
    await this.tab("inbox", { fresh: true });
    const card = this.inboxCard(senderName);
    await expect(card).toBeVisible();
    const open = card.getByRole("button", { name: t("openProfile") });
    await this.hydrated(open);
    await open.click();
    await expect(this.page.locator("article h2").first()).toBeVisible();
    await this.settle();
  }

  /** The sender's card in the Inbox: heading "Name, age". */
  inboxCard(senderName: string) {
    return this.page.locator("article").filter({ has: this.page.locator("h2", { hasText: new RegExp(`^${senderName},`) }) });
  }

  async signOut() {
    await this.page.getByRole("button", { name: "Sign out" }).first().click();
    await this.settle();
  }

  async close() {
    await this.settle().catch(() => undefined);
    await this.ctx.close();
  }
}
