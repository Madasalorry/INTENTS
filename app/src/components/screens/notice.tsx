import type { ReactNode } from "react";
import { S } from "./style";
import { T } from "./copy-context";

/**
 * The privacy notice, shown before the profile form and before the app. One decision: agree.
 * `userSlot` is the sign-out control, so someone who does not agree can leave.
 */
export function NoticeView({
  onAccept,
  busy,
  error,
  userSlot,
}: {
  onAccept: () => void;
  busy?: boolean;
  error?: string;
  userSlot?: ReactNode;
}) {
  return (
    <main className="mx-auto max-w-md px-6 py-10">
      <h1 className="font-display type-4xl">
        <T k="noticeTitle" />
      </h1>
      <p className="mt-4 text-muted">
        <T k="noticeIntro" />
      </p>
      <ul className="mt-6 space-y-4">
        {(["noticeWhatYouAdd", "noticeWhoSees", "noticePreferences", "noticeUsage", "noticeKeeping", "noticeDelete"] as const).map((key) => (
          <li key={key}>
            <T k={key} />
          </li>
        ))}
      </ul>
      {error && <p className="mt-4 type-sm text-accent">{error}</p>}
      <button type="button" disabled={busy} className={`${S.primary} mt-8`} onClick={onAccept}>
        <T k={busy ? "noticeWorking" : "noticeAgree"} />
      </button>
      {userSlot && <div className="mt-6">{userSlot}</div>}
    </main>
  );
}
