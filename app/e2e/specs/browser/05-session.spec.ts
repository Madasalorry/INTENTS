import { expect, test } from "@playwright/test";
import { BASE_URL } from "../../lib/config.mjs";
import { observe } from "../../lib/checks.ts";
import { maxSeq, q } from "../../lib/db.ts";
import { Events } from "../../lib/events.ts";
import { Tester } from "../../lib/tester.ts";

test("a whole session from sign-in to sign-out: every event is in the right session, in order, and nothing is written after sign-out", async ({ browser }) => {
  const a = await Tester.create(browser, { label: "Sess" });
  const other = await Tester.create(browser, { label: "SessOther" });
  try {
    const startSeq = await maxSeq();
    // a deliberate tour: each tab once, then sign out
    const tour = ["discover", "inbox", "chat", "you", "discover"] as const;
    await a.signOut();
    await a.signIn(); // fresh session: the tour below is all in this one
    const session = a.sessionId;
    for (const tab of tour) await a.tab(tab, { fresh: true });
    await a.signOut();
    await expect.poll(async () => (await q(`select 1 from events where session_id=$1 and name='sign_out'`, [session])).length).toBe(1);

    const rows = await q(`select * from events where session_id=$1 order by seq`, [session]);
    const names = rows.map((r) => r.name);

    // started once, first
    expect(names[0], "session_start is the first event of a session").toBe("session_start");
    expect(names.filter((n) => n === "session_start")).toHaveLength(1);
    expect(names.filter((n) => n === "session_context")).toHaveLength(1);
    // ended once, last: nothing is written for the session after sign-out
    expect(names.at(-1)).toBe("sign_out");
    expect(names.filter((n) => n === "sign_out")).toHaveLength(1);
    const lastSeq = Number(rows.at(-1)!.seq);

    // the screens opened are the screens recorded, in order (the first load of Discover included)
    const screens = rows.filter((r) => r.name === "screen_viewed").map((r) => r.props.screen);
    expect(screens, "screen_viewed is exactly the sequence of screens the person opened").toEqual(a.visits);

    // every event in the session is this person's: no other user's events carry this session id
    for (const r of rows) {
      const people = [r.user_id, r.subject_id, r.props.sender_id, r.props.recipient_id].filter(Boolean);
      expect(people.length === 0 || people.includes(a.userId), `${r.name} (seq ${r.seq}) belongs to the session's user`).toBe(true);
    }
    // seq strictly increasing and created_at never going backwards inside the session
    const seqs = rows.map((r) => Number(r.seq));
    expect(seqs).toEqual([...seqs].sort((x, y) => x - y));
    const times = rows.map((r) => new Date(r.created_at).getTime());
    expect(times, "created_at is non-decreasing with seq").toEqual([...times].sort((x, y) => x - y));

    // after sign-out the session is dead: protected calls are refused and write no events
    const refused = await a.ctx.request.post(`${BASE_URL}/api/v1/interests`, { data: { recipient_id: "demo-1", level: "standard" } });
    expect(refused.status()).toBe(401);
    const after = await q(`select * from events where seq > $1 and (session_id = $2 or user_id = $3)`, [lastSeq, session, a.userId]);
    expect(after.filter((e) => e.name !== "sign_in"), "no events for the person after sign-out").toEqual([]);

    // the other person's session is untouched by all of this
    const theirs = await q(`select name from events where session_id = $1`, [other.sessionId]);
    expect(theirs.some((e) => e.name === "sign_out")).toBe(false);
    void startSeq;
  } finally {
    await Promise.all([a.close(), other.close()]);
  }
});

test("two sessions of one person stay separate; a second device does not borrow the first one's session id", async ({ browser }) => {
  const a = await Tester.create(browser, { label: "TwoDev" });
  let second: Tester | undefined;
  try {
    const first = a.sessionId;
    second = await a.secondDevice(browser, "10.78.0.9");
    expect(second.sessionId).not.toBe(first);
    await second.tab("inbox", { fresh: true });
    await a.tab("you", { fresh: true });
    const s1 = await q(`select name, props from events where session_id=$1 order by seq`, [first]);
    const s2 = await q(`select name, props from events where session_id=$1 order by seq`, [second.sessionId]);
    expect(s1.filter((e) => e.name === "session_start")).toHaveLength(1);
    expect(s2.filter((e) => e.name === "session_start")).toHaveLength(1);
    expect(s2.filter((e) => e.name === "screen_viewed").map((e) => e.props.screen)).toEqual(second.visits);
    // device 1 signing out must not end device 2
    await a.signOut();
    await second.tab("chat", { fresh: true });
    expect(await second.nav("chat").isVisible(), "signing out on one device leaves the other signed in").toBe(true);
    observe("analytics", "Session end is not an event: it is derived (last event, or 30 minutes of silence). A browser closed without Sign out leaves no end marker, by design (docs/demo/EVENTS.md).");
  } finally {
    await a.close();
    await second?.close();
  }
});
