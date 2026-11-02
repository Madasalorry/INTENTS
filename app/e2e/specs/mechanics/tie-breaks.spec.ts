/**
 * docs/14: ties are broken by profile updated time (Discover) and by interest created time (Inbox),
 * newest first. These tests build exact ties on compatibility and give the two people timestamps on
 * different days, including a date whose text sorts the wrong way round. The oracle compares real
 * times, so a tie-break that compares text instead of time is caught.
 */
import { expect, test } from "@playwright/test";
import { BASE_URL } from "../../lib/config.mjs";
import { q } from "../../lib/db.ts";
import { expectedDiscover } from "../../lib/oracle.ts";
import { Tester } from "../../lib/tester.ts";

/** A number of days back whose Date text sorts AFTER now's text: a text comparison would call that date "newer". */
function misleadingAge() {
  const now = new Date();
  for (let d = 2; d <= 90; d += 1) {
    const older = new Date(now.getTime() - d * 86_400_000);
    if (String(older) > String(now)) return d;
  }
  return null;
}

test("ties on compatibility: Discover puts the most recently updated profile first, and the Inbox the newest interest", async ({ browser }) => {
  const days = misleadingAge();
  test.skip(days === null, "No past date within 90 days sorts after today as text, so this check cannot tell time order from text order today.");
  const v = await Tester.create(browser, { label: "TieV", age: 30 });
  const oldA = await Tester.create(browser, { label: "TieOld", age: 33 });
  const newA = await Tester.create(browser, { label: "TieNew", age: 33 });
  const oldB = await Tester.create(browser, { label: "TieSOld", age: 33 });
  const newB = await Tester.create(browser, { label: "TieSNew", age: 33 });
  try {
    // Discover tie: same age, city, intent, and the same last-active time, so only updated_at differs
    const older = new Date(Date.now() - days! * 86_400_000).toISOString();
    await q(`update profiles set last_active_at = now(), updated_at = $2 where user_id = $1`, [oldA.userId, older]);
    await q(`update profiles set last_active_at = now(), updated_at = now() where user_id = $1`, [newA.userId]);
    // Inbox tie: B senders send the same level to V; the first one's interest is made `days` days older
    for (const b of [oldB, newB]) {
      await q(`update profiles set last_active_at = now() where user_id = $1`, [b.userId]);
      expect(await b.openInDiscover(v.name)).toBe(true);
      await b.choose("high");
    }
    const first = (await q(`select id from interests where sender_id=$1`, [oldB.userId]))[0]!.id;
    await q(`update interests set created_at = $2 where id = $1`, [first, older]);

    // prove the premise: the independent score for the two profiles is exactly equal
    const exp = (await expectedDiscover(v.userId)).list;
    expect(exp.find((x) => x.id === oldA.userId)!.score, "the two profiles tie on compatibility").toBe(exp.find((x) => x.id === newA.userId)!.score);

    await v.tab("discover", { fresh: true });
    const names = await v.discoverNames();
    const iNew = names.indexOf(newA.name), iOld = names.indexOf(oldA.name);
    expect(iNew, "both are in Discover").toBeGreaterThanOrEqual(0);
    expect(iOld).toBeGreaterThanOrEqual(0);
    expect.soft(iNew, `profile updated now must come before the one updated ${days} days ago (docs/14: tie-break = profile updated time, newest first)`).toBeLessThan(iOld);

    const inbox = await v.inboxNames();
    expect.soft(inbox.indexOf(newB.name), `interest created now must come before the one created ${days} days ago (docs/14: tie-break = interest created time, newest first)`).toBeLessThan(inbox.indexOf(oldB.name));
    void BASE_URL;
  } finally {
    await Promise.all([v, oldA, newA, oldB, newB].map((x) => x.close()));
  }
});
